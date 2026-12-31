using CivicPortal.API.Models;

namespace CivicPortal.API.Services.Interfaces;

public record SlaEvaluation(string Status, double RemainingHours, bool IsOverdue);

public interface ISlaService
{
    DateTime CalculateDueDate(int categorySlaHours, string priority, DateTime createdAtUtc);
    SlaEvaluation Evaluate(CivicIssue issue, DateTime? nowUtc = null);
    bool IsValidPriority(string priority);
    string NormalizePriority(string? priority);
}
