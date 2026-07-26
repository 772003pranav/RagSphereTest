import json
import os
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from openai import AzureOpenAI

from app.context.research_pack import (
    Competitor,
    ExtractedInsight,
    OrganizationContext,
    SourceInfo,
    TrendReport,
)
from app.core.config import settings
from app.prompts.research.competitor_discovery_prompt import (
    competitor_discovery_prompt,
)
from app.prompts.research.insight_extraction_prompt import (
    insight_extraction_prompt,
)
from app.prompts.research.rag_trend_analysis_prompt import (
    rag_trend_analysis_prompt,
)
from app.prompts.research.trend_generation_prompt import (
    trend_generation_prompt,
)
from app.tools.research_tool import ResearchTool
from app.tools.web_search_tool import WebSearchTool
from app.utils.schema_transformer import transform_to_new_schema


load_dotenv()


class ResearchContextAdapter:

    def __init__(
        self,
        query: str = "",
        knowledge_context: Optional[list] = None,
        extra: Optional[dict] = None,
    ):
        self.query = query or ""
        self.user_query = query or ""
        self.knowledge_context = knowledge_context or []
        self.extra = extra or {}

    def model_dump(
        self,
    ):
        data = {
            "query": self.query,
            "user_query": self.user_query,
            "knowledge_context": self.knowledge_context,
        }

        data.update(
            self.extra
        )

        return data


class ResearchAgent:

    def __init__(
        self,
    ):
        self.client = AzureOpenAI(
            api_key=(
                os.getenv("AZURE_OPENAI_API_KEY")
                or settings.AZURE_OPENAI_API_KEY
            ),
            azure_endpoint=(
                os.getenv("AZURE_OPENAI_ENDPOINT")
                or settings.AZURE_OPENAI_ENDPOINT
            ),
            api_version=(
                os.getenv("AZURE_OPENAI_API_VERSION")
                or settings.AZURE_OPENAI_GPT5DOT1_API_VERSION
            ),
        )

        self.deployment_name = (
            os.getenv("AZURE_OPENAI_GPT5DOT1_DEPLOYMENT_NAME")
            or settings.AZURE_OPENAI_GPT5DOT1_DEPLOYMENT_NAME
        )

        self.web_search_tool = WebSearchTool()
        self.research_tool = ResearchTool()

    def _normalize_context_item(
        self,
        item,
    ):

        if isinstance(
            item,
            dict,
        ):
            return {
                "text": str(
                    item.get(
                        "text",
                        "",
                    )
                ),
                "citation": item.get(
                    "citation",
                    "[RAG]",
                ),
                "metadata": item.get(
                    "metadata",
                    {},
                )
                or {},
            }

        return {
            "text": str(
                item
            ),
            "citation": "[RAG]",
            "metadata": {},
        }

    def _normalize_knowledge_context(
        self,
        query: str = "",
        context_items: Optional[list] = None,
    ):

        normalized_items = []

        if context_items:

            for item in context_items:

                normalized_item = self._normalize_context_item(
                    item
                )

                if normalized_item.get(
                    "text",
                ):
                    normalized_items.append(
                        normalized_item
                    )

        if (
            not normalized_items
            and query
        ):

            normalized_items.append(
                {
                    "text": query,
                    "citation": "[User Query]",
                    "metadata": {
                        "heading": "User Query",
                    },
                }
            )

        return normalized_items

    def _normalize_org_context(
        self,
        org_context=None,
        query: Optional[str] = None,
        context_items: Optional[list] = None,
    ):

        if isinstance(
            org_context,
            OrganizationContext,
        ):
            return org_context

        if hasattr(
            org_context,
            "knowledge_context",
        ) and hasattr(
            org_context,
            "model_dump",
        ):
            return org_context

        if isinstance(
            org_context,
            str,
        ):
            query = query or org_context

            return ResearchContextAdapter(
                query=query,
                knowledge_context=self._normalize_knowledge_context(
                    query=query,
                    context_items=context_items,
                ),
            )

        if isinstance(
            org_context,
            list,
        ):

            return ResearchContextAdapter(
                query=query or "",
                knowledge_context=self._normalize_knowledge_context(
                    query=query or "",
                    context_items=org_context,
                ),
            )

        if isinstance(
            org_context,
            dict,
        ):

            try:
                return OrganizationContext(
                    **org_context
                )

            except Exception:

                context_query = (
                    query
                    or org_context.get(
                        "query",
                        "",
                    )
                    or org_context.get(
                        "user_query",
                        "",
                    )
                )

                raw_context = (
                    org_context.get(
                        "knowledge_context",
                    )
                    or org_context.get(
                        "context_items",
                    )
                    or org_context.get(
                        "chunks",
                    )
                    or context_items
                    or []
                )

                return ResearchContextAdapter(
                    query=context_query,
                    knowledge_context=self._normalize_knowledge_context(
                        query=context_query,
                        context_items=raw_context,
                    ),
                    extra=org_context,
                )

        return ResearchContextAdapter(
            query=query or "",
            knowledge_context=self._normalize_knowledge_context(
                query=query or "",
                context_items=context_items,
            ),
        )

    def _safe_json(
        self,
        text: str,
    ):

        try:
            return json.loads(
                text
            )

        except Exception:
            cleaned = (
                text
                or ""
            ).strip()

            if cleaned.startswith(
                "```json"
            ):
                cleaned = (
                    cleaned
                    .replace(
                        "```json",
                        "",
                        1,
                    )
                    .replace(
                        "```",
                        "",
                    )
                    .strip()
                )

            elif cleaned.startswith(
                "```"
            ):
                cleaned = (
                    cleaned
                    .replace(
                        "```",
                        "",
                    )
                    .strip()
                )

            return json.loads(
                cleaned
            )

    def _call_llm(
        self,
        prompt: str,
    ) -> str:

        response = self.client.chat.completions.create(
            model=self.deployment_name,
            messages=[
                {
                    "role": "system",
                    "content": "Return valid JSON only.",
                },
                {
                    "role": "user",
                    "content": prompt,
                },
            ],
            temperature=0.2,
            max_completion_tokens=3000,
        )

        content = (
            response
            .choices[0]
            .message
            .content
        )

        return content or ""

    def run_from_rag(
        self,
        query: str,
        context_items: list,
    ):

        safe_context_items = (
            context_items
            or []
        )

        rag_context = "\n\n".join(
            [
                str(
                    item.get(
                        "text",
                        "",
                    )
                )[:1500]
                for item in safe_context_items
                if isinstance(
                    item,
                    dict,
                )
            ]
        )

        if not rag_context:
            rag_context = query

        prompt = rag_trend_analysis_prompt(
            query=query,
            rag_context=rag_context,
        )

        llm_output = self._call_llm(
            prompt
        )

        with open(
            "rta_output.txt",
            "w",
            encoding="utf-8",
        ) as file:
            file.write(
                llm_output
            )

        try:
            return self._safe_json(
                llm_output
            )

        except Exception:

            return {
                "raw_output": llm_output,
            }

    def discover_competitors(
        self,
        org_context,
    ):

        try:
            context_payload = (
                org_context.model_dump()
                if hasattr(
                    org_context,
                    "model_dump",
                )
                else {}
            )

            prompt = competitor_discovery_prompt(
                context_payload
            )

            llm_output = self._call_llm(
                prompt
            )

            data = self._safe_json(
                llm_output
            )

            if (
                isinstance(
                    data,
                    dict,
                )
                and "error" in data
            ):
                return []

            if isinstance(
                data,
                dict,
            ):
                competitors_data = data.get(
                    "competitors",
                    [],
                )
            else:
                competitors_data = data

            competitors = []

            for item in competitors_data:

                if not isinstance(
                    item,
                    dict,
                ):
                    continue

                name = item.get(
                    "name"
                )

                if not name:
                    continue

                competitors.append(
                    Competitor(
                        name=name,
                        reason=item.get(
                            "reason",
                        ),
                        possible_website=item.get(
                            "possible_website",
                        ),
                    )
                )

            return competitors

        except Exception as exc:

            return [
                Competitor(
                    name="Internal Knowledge Base",
                    reason=f"Competitor discovery skipped: {str(exc)}",
                    possible_website=None,
                )
            ]

    def discover_sources(
        self,
        competitors: List[Competitor],
    ) -> List[SourceInfo]:

        sources = []

        for competitor in competitors:

            try:

                if competitor.possible_website:

                    sources.append(
                        SourceInfo(
                            competitor_name=competitor.name,
                            url=competitor.possible_website,
                            source_type="official_website",
                            is_valid=True,
                        )
                    )

                query = (
                    f"{competitor.name} new products marketing campaign "
                    f"pricing expansion"
                )

                search_results = self.web_search_tool.search_sources(
                    query,
                    max_results=3,
                )

                for result in search_results:

                    url = result.get(
                        "url"
                    )

                    if not url:
                        continue

                    sources.append(
                        SourceInfo(
                            competitor_name=competitor.name,
                            url=url,
                            source_type="search_result",
                            is_valid=True,
                        )
                    )

            except Exception:
                continue

        unique_sources = []
        seen_urls = set()

        for source in sources:

            if source.url in seen_urls:
                continue

            unique_sources.append(
                source
            )

            seen_urls.add(
                source.url
            )

        return unique_sources

    def collect_data(
        self,
        sources: List[SourceInfo],
    ):

        collected_docs = []

        for source in sources:

            try:

                scraped = self.research_tool.collect_url_content(
                    source.url
                )

                if not scraped:
                    continue

                if scraped.get(
                    "error",
                ):
                    continue

                content = scraped.get(
                    "content",
                    "",
                )

                if len(
                    content.strip()
                ) < 100:
                    continue

                collected_docs.append(
                    {
                        "competitor_name": source.competitor_name,
                        "source_url": source.url,
                        "title": scraped.get(
                            "title",
                        ),
                        "content": content,
                        "scraped_at": scraped.get(
                            "scraped_at",
                        ),
                    }
                )

            except Exception:
                continue

        return collected_docs

    def extract_insights(
        self,
        collected_docs: list,
    ) -> List[ExtractedInsight]:

        insights = []

        for doc in collected_docs:

            try:

                prompt = insight_extraction_prompt(
                    content=doc.get(
                        "content",
                        "",
                    ),
                    competitor_name=doc.get(
                        "competitor_name",
                        "Unknown",
                    ),
                    source_url=doc.get(
                        "source_url",
                        "RAG",
                    ),
                )

                llm_output = self._call_llm(
                    prompt
                )

                data = self._safe_json(
                    llm_output
                )

                insights.append(
                    ExtractedInsight(
                        competitor_name=data.get(
                            "competitor_name",
                            doc.get(
                                "competitor_name",
                                "Unknown",
                            ),
                        ),
                        source_url=data.get(
                            "source_url",
                            doc.get(
                                "source_url",
                                "RAG",
                            ),
                        ),
                        product_information=data.get(
                            "product_information",
                            {},
                        ),
                        marketing_information=data.get(
                            "marketing_information",
                            {},
                        ),
                        trend_signals=data.get(
                            "trend_signals",
                            [],
                        ),
                        citations=data.get(
                            "citations",
                            [
                                doc.get(
                                    "source_url",
                                    "RAG",
                                )
                            ],
                        ),
                    )
                )

            except Exception as exc:

                insights.append(
                    ExtractedInsight(
                        competitor_name=doc.get(
                            "competitor_name",
                            "Unknown",
                        ),
                        source_url=doc.get(
                            "source_url",
                            "RAG",
                        ),
                        product_information={},
                        marketing_information={},
                        trend_signals=[
                            f"Extraction failed: {str(exc)}"
                        ],
                        citations=[
                            doc.get(
                                "source_url",
                                "RAG",
                            )
                        ],
                    )
                )

        return insights

    def generate_trends(
        self,
        insights: List[ExtractedInsight],
    ) -> Listtry:

            insight_payload = [
                item.model_dump()
                for item in insights
            ]

            prompt = trend_generation_prompt(
                insight_payload
            )

            llm_output = self._call_llm(
                prompt
            )

            data = self._safe_json(
                llm_output
            )

            return data.get(
                "final_trends",
                [],
            )

        except Exception as exc:

            return [
                f"Trend generation failed: {str(exc)}"
            ]

    def run(
        self,
        org_context=None,
        query: Optional[str] = None,
        context_items: Optional[list] = None,
    ):

        org_context = self._normalize_org_context(
            org_context=org_context,
            query=query,
            context_items=context_items,
        )

        collected_docs = []

        knowledge_context = (
            getattr(
                org_context,
                "knowledge_context",
                [],
            )
            or []
        )

        for item in knowledge_context:

            normalized_item = self._normalize_context_item(
                item
            )

            content = normalized_item.get(
                "text",
                "",
            )

            if not content:
                continue

            metadata = normalized_item.get(
                "metadata",
                {},
            )

            collected_docs.append(
                {
                    "competitor_name": "Internal Knowledge Base",
                    "source_url": normalized_item.get(
                        "citation",
                        "RAG",
                    ),
                    "title": metadata.get(
                        "heading",
                        "Knowledge Context",
                    ),
                    "content": content,
                    "scraped_at": None,
                }
            )

        competitors = self.discover_competitors(
            org_context
        )

        sources = self.discover_sources(
            competitors
        )

        web_docs = self.collect_data(
            sources
        )

        collected_docs.extend(
            web_docs
        )

        extracted_insights = self.extract_insights(
            collected_docs
        )

        final_trends = self.generate_trends(
            extracted_insights
        )

        try:

            return transform_to_new_schema(
                analysis_context=org_context,
                competitors=competitors,
                sources=sources,
                extracted_insights=extracted_insights,
                final_trends=final_trends,
            )

        except Exception as exc:

            return {
                "query": getattr(
                    org_context,
                    "query",
                    query or "",
                ),
                "status": "partial_success",
                "error": str(
                    exc
                ),
                "competitors": [
                    item.model_dump()
                    if hasattr(
                        item,
                        "model_dump",
                    )
                    else str(
                        item
                    )
                    for item in competitors
                ],
                "sources": [
                    item.model_dump()
                    if hasattr(
                        item,
                        "model_dump",
                    )
                    else str(
                        item
                    )
                    for item in sources
                ],
                "insights": [
                    item.model_dump()
                    if hasattr(
                        item,
                        "model_dump",
                    )
                    else str(
                        item
                    )
                    for item in extracted_insights
                ],
                "final_trends": final_trends,
            }
