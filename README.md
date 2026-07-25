def _build_findings(
    self,
    external_results: list[dict],
) -> list[ResearchFinding]:

    findings: list[ResearchFinding] = []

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

        finding_citations: list[Citation] = []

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
