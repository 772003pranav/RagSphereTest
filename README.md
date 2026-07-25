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
