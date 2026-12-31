using CivicPortal.API.Models;
using CivicPortal.API.Services.Interfaces;

namespace CivicPortal.API.Services;

public class SlaService : ISlaService
{
    private static readonly string[] ValidPriorities = ["Low", "Medium", "High", "Critical"];

    public bool IsValidPriority(string priority) =>
        ValidPriorities.Contains(priority, StringComparer.OrdinalIgnoreCase);

    public string NormalizePriority(string? priority)
    {
        if (string.IsNullOrWhiteSpace(priority)) return "Medium";
        var match = ValidPriorities.FirstOrDefault(p => p.Equals(priority.Trim(), StringComparison.OrdinalIgnoreCase));
        return match ?? "Medium";
    }

    public DateTime CalculateDueDate(int categorySlaHours, string priority, DateTime createdAtUtc)
    {
        var baseHours = Math.Max(4, categorySlaHours);
        var adjustedHours = NormalizePriority(priority) switch
        {
            "Critical" => Math.Max(6, (int)Math.Round(baseHours * 0.5)),
            "High" => Math.Max(8, (int)Math.Round(baseHours * 0.75)),
            "Low" => (int)Math.Round(baseHours * 1.25),
            _ => baseHours
        };

        return createdAtUtc.AddHours(adjustedHours);
    }

    public SlaEvaluation Evaluate(CivicIssue issue, DateTime? nowUtc = null)
    {
        var now = nowUtc ?? DateTime.UtcNow;

        if (issue.Status == "Rejected")
        {
            return new SlaEvaluation("Cancelled", 0, false);
        }

        if (issue.Status is "Resolved" or "Closed")
        {
            var resolvedAt = issue.ResolvedAt ?? issue.UpdatedAt;
            var diff = Math.Round((issue.SlaDueAt - resolvedAt).TotalHours, 1);
            return resolvedAt <= issue.SlaDueAt
                ? new SlaEvaluation("Met", diff, false)
                : new SlaEvaluation("Breached", diff, true);
        }

        var remaining = Math.Round((issue.SlaDueAt - now).TotalHours, 1);
        if (remaining < 0)
        {
            return new SlaEvaluation("Overdue", remaining, true);
        }

        var totalWindow = Math.Max(1, (issue.SlaDueAt - issue.CreatedAt).TotalHours);
        var atRiskThreshold = Math.Min(4.0, totalWindow * 0.25);

        return remaining <= atRiskThreshold
            ? new SlaEvaluation("AtRisk", remaining, false)
            : new SlaEvaluation("OnTrack", remaining, false);
    }
}
