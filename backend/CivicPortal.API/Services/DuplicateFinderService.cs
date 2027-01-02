using CivicPortal.API.Data;
using CivicPortal.API.DTOs;
using CivicPortal.API.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CivicPortal.API.Services;

public class DuplicateFinderService(AppDbContext db) : IDuplicateFinderService
{
    private static readonly HashSet<string> StopWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "the", "and", "for", "with", "near", "from", "that", "this", "have", "has", "was", "are", "our", "out", "due", "very"
    };

    public async Task<IReadOnlyList<DuplicateCandidateDto>> FindPotentialDuplicatesAsync(DuplicateCheckRequest request)
    {
        var cutoff = DateTime.UtcNow.AddDays(-30);

        var candidates = await db.CivicIssues
            .AsNoTracking()
            .Where(i =>
                i.CategoryId == request.CategoryId &&
                i.ParentIssueId == null &&
                i.Status != "Rejected" &&
                i.Status != "Duplicate" &&
                i.Status != "Closed" &&
                i.CreatedAt >= cutoff)
            .OrderByDescending(i => i.CreatedAt)
            .Take(60)
            .ToListAsync();

        var inputTokens = Tokenize(request.Title);
        var results = new List<DuplicateCandidateDto>();

        foreach (var issue in candidates)
        {
            double? distanceMeters = null;
            double geoScore = 0;

            if (request.Latitude.HasValue && request.Longitude.HasValue &&
                issue.Latitude.HasValue && issue.Longitude.HasValue)
            {
                distanceMeters = Math.Round(CalculateHaversineMeters(
                    (double)request.Latitude.Value, (double)request.Longitude.Value,
                    (double)issue.Latitude.Value, (double)issue.Longitude.Value), 1);

                if (distanceMeters <= 100) geoScore = 0.65;
                else if (distanceMeters <= 250) geoScore = 0.45;
                else if (distanceMeters <= 500) geoScore = 0.30;
            }

            var wardScore = issue.WardId == request.WardId ? 0.25 : 0.0;
            var candidateTokens = Tokenize($"{issue.Title} {issue.AddressLandmark}");
            var textScore = CalculateJaccard(inputTokens, candidateTokens) * 0.6;

            var totalScore = Math.Min(1.0, geoScore + wardScore + textScore);

            var isClose = distanceMeters.HasValue && distanceMeters.Value <= 500;
            var isSameWardSimilar = issue.WardId == request.WardId && (totalScore >= 0.35 || textScore >= 0.12);

            if (isClose || isSameWardSimilar)
            {
                results.Add(new DuplicateCandidateDto(
                    issue.Id,
                    issue.TicketCode,
                    issue.Title,
                    issue.Status,
                    issue.AddressLandmark,
                    issue.UpvoteCount,
                    Math.Round(totalScore * 100, 0),
                    distanceMeters,
                    issue.CreatedAt
                ));
            }
        }

        return results
            .OrderByDescending(r => r.SimilarityScore)
            .ThenBy(r => r.DistanceMeters ?? double.MaxValue)
            .Take(5)
            .ToList();
    }

    private static HashSet<string> Tokenize(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return [];
        var separators = new[] { ' ', ',', '.', ';', ':', '-', '_', '/', '(', ')', '!', '?' };
        return text
            .Split(separators, StringSplitOptions.RemoveEmptyEntries)
            .Select(t => t.Trim().ToLowerInvariant())
            .Where(t => t.Length >= 3 && !StopWords.Contains(t))
            .ToHashSet();
    }

    private static double CalculateJaccard(HashSet<string> a, HashSet<string> b)
    {
        if (a.Count == 0 || b.Count == 0) return 0;
        var intersection = a.Intersect(b).Count();
        var union = a.Union(b).Count();
        return union == 0 ? 0 : (double)intersection / union;
    }

    private static double CalculateHaversineMeters(double lat1, double lon1, double lat2, double lon2)
    {
        const double EarthRadiusMeters = 6371000;
        var dLat = ToRadians(lat2 - lat1);
        var dLon = ToRadians(lon2 - lon1);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                Math.Cos(ToRadians(lat1)) * Math.Cos(ToRadians(lat2)) *
                Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
        var c = 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
        return EarthRadiusMeters * c;
    }

    private static double ToRadians(double deg) => deg * Math.PI / 180.0;
}
