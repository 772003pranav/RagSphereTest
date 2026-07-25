from datetime import datetime

from app.services.research.external_search_service import (
    ExternalSearchService,
)
from app.services.research.models import (
    Citation,
    ForecastResult,
    ResearchFinding,
    ResearchPack,
    TrendMetric,
)
from app.services.research.trend_analyzer_service import (
    TrendAnalyzerService,
)
from app.services.research.forecasting_service import (
    ForecastingService,
)
from app.services.research.executive_research_summary_service import (
    ExecutiveResearchSummaryService,
)
from app.services.research.research_cache_service import (
    ResearchCacheService,
)


class ResearchAgent:
    def __init__(
        self,
        cache_service: ResearchCacheService | None = None,
    ):
        self.cache_service = cache_service

        self.external_search_service = (
            ExternalSearchService()
        )

        self.trend_analyzer_service = (
            TrendAnalyzerService()
        )

        self.forecasting_service = (
            ForecastingService()
        )

        self.summary_service = (
            ExecutiveResearchSummaryService()
        )

    async def run(
        self,
        query: str,
        trend_csv_path: str | None = None,
        forecast_csv_path: str | None = None,
        use_cache: bool = True,
    ) -> dict:

        if use_cache and self.cache_service:
            cached = await (
                self.cache_service.get_cached_research(
                    query
                )
            )

            if cached:
                return cached

        external_results = (
            self.external_search_service.search(
                query=query,
            )
        )

        findings = self._build_findings(
            external_results
        )

        citations = self._extract_citations(
            findings
        )

        trends = self._build_trends(
            query=query,
            trend_csv_path=trend_csv_path,
        )

        forecasts = self._build_forecasts(
            query=query,
            forecast_csv_path=forecast_csv_path,
        )

        executive_summary = (
            self.summary_service.generate_summary(
                query=query,
                findings=findings,
                trends=trends,
                forecasts=forecasts,
            )
        )

        research_pack = ResearchPack(
            query=query,
            generated_at=datetime.utcnow(),
            findings=findings,
            trends=trends,
            forecasts=forecasts,
            executive_summary=executive_summary,
            citations=citations,
        )

        result = research_pack.to_dict()

        result["external_results_count"] = (
            len(external_results)
        )

        result["source_count"] = (
            len(citations)
        )

        if self.cache_service:
            await self.cache_service.save_research(
                query=query,
                research_pack=result,
            )

        return result

    def _build_findings(
        self,
        external_results: list[dict],
    ) -> listfindings = []

        for item in external_results:

            title = (
                item.get("title")
                or "Research Finding"
            )

            summary = (
                item.get("content")
                or item.get("summary")
                or item.get("snippet")
                or ""
            )

            url = (
                item.get("url")
                or ""
            )

            source = (
                item.get("source")
                or item.get(
                    "provider",
                    "external_search",
                )
            )

            finding_citations = []

            if url:
                finding_citations.append(
                    Citation(
                        title=title,
                        url=url,
                        source=source,
                        published_date=item.get(
                            "published_date"
                        ),
                        confidence_score=float(
                            item.get(
                                "score",
                                1.0,
                            )
                        ),
                    )
                )

            findings.append(
                ResearchFinding(
                    title=title,
                    summary=summary,
                    category="external_research",
                    sentiment="neutral",
                    citations=finding_citations,
                    metadata={
                        "source": source,
                        "url": url,
                        "provider": item.get(
                            "provider",
                            "external_search",
                        ),
                    },
                )
            )

        return findings

    def _extract_citations(
        self,
        findings: list[ResearchFinding],
    ) -> list[Citation]:

        citations = []
        seen = set()

        for finding in findings:

            for citation in finding.citations:

                key = (
                    citation.url
                    or ""
                ).strip().lower()

                if not key:
                    continue

                if key in seen:
                    continue

                seen.add(key)

                citations.append(
                    citation
                )

        return citations

    def _build_trends(
        self,
        query: str,
        trend_csv_path: str | None,
    ) -> list[TrendMetric]:

        if not trend_csv_path:
            return []

        try:
            trend = (
                self.trend_analyzer_service.analyze_csv(
                    csv_path=trend_csv_path,
                    topic=query,
                )
            )

            return [trend]

        except Exception:
            return []

    def _build_forecasts(
        self,
        query: str,
        forecast_csv_path: str | None,
    ) -> list[ForecastResult]:

        if not forecast_csv_path:
            return []

        try:
            forecast = (
                self.forecasting_service.forecast_csv(
                    csv_path=forecast_csv_path,
                    topic=query,
                )
            )

            return [forecast]

        except Exception:
            return []

    def should_trigger_research(
        self,
        query: str,
    ) -> bool:

        query = query.lower()

        keywords = [
            "research",
            "latest",
            "recent",
            "trend",
            "market",
            "competitor",
            "industry",
            "news",
            "forecast",
            "predict",
            "future",
            "outlook",
            "signals",
            "external",
            "web",
        ]

        return any(
            keyword in query
            for keyword in keywords
        )
