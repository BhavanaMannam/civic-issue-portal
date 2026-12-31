namespace CivicPortal.API.DTOs;

public record AdminAnalyticsDto(
    int TotalIssues,
    int OpenIssues,
    int InProgressIssues,
    int ResolvedIssues,
    int ClosedIssues,
    int OverdueIssues,
    int AtRiskIssues,
    int UnassignedIssues,
    double SlaCompliancePercent,
    double AverageResolutionHours,
    double AverageCitizenRating,
    int TotalRatings,
    IReadOnlyList<BreakdownItemDto> ByStatus,
    IReadOnlyList<BreakdownItemDto> ByCategory,
    IReadOnlyList<BreakdownItemDto> ByWard,
    IReadOnlyList<BreakdownItemDto> ByPriority,
    IReadOnlyList<OfficerPerformanceDto> OfficerPerformance,
    IReadOnlyList<DailyTrendDto> Last14DaysTrend
);

public record BreakdownItemDto(
    string Label,
    int Count,
    int OverdueCount,
    int ResolvedCount,
    string? ColorHex = null
);

public record OfficerPerformanceDto(
    int OfficerId,
    string OfficerName,
    string Department,
    int ActiveCount,
    int ResolvedCount,
    int OverdueCount,
    double AvgResolutionHours,
    double AvgRating
);

public record DailyTrendDto(
    string Date,
    int Reported,
    int Resolved
);
