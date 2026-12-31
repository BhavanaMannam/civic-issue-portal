using System.Globalization;
using System.Text;
using CivicPortal.API.Models;
using CivicPortal.API.Services.Interfaces;
using CsvHelper;

namespace CivicPortal.API.Services;

public class CsvExportService(ISlaService slaService) : ICsvExportService
{
    public byte[] ExportIssuesCsv(IEnumerable<CivicIssue> issues)
    {
        using var memory = new MemoryStream();
        using var writer = new StreamWriter(memory, new UTF8Encoding(encoderShouldEmitUTF8Identifier: true));
        using var csv = new CsvWriter(writer, CultureInfo.InvariantCulture);

        var rows = issues.Select(i =>
        {
            var sla = slaService.Evaluate(i);
            return new IssueCsvRow(
                i.TicketCode,
                i.Title,
                i.Category?.Name ?? "",
                i.Category?.DepartmentName ?? "",
                i.Ward != null ? $"{i.Ward.WardNumber} - {i.Ward.Name}" : "",
                i.Priority,
                i.Status,
                sla.Status,
                i.UpvoteCount,
                i.Reporter?.FullName ?? "",
                i.AssignedOfficer?.FullName ?? "Unassigned",
                i.AddressLandmark,
                i.Latitude?.ToString(CultureInfo.InvariantCulture) ?? "",
                i.Longitude?.ToString(CultureInfo.InvariantCulture) ?? "",
                i.CreatedAt.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                i.SlaDueAt.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                i.ResolvedAt?.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture) ?? "",
                i.FeedbackRating?.Stars.ToString() ?? ""
            );
        });

        csv.WriteRecords(rows);
        writer.Flush();
        return memory.ToArray();
    }

    private sealed record IssueCsvRow(
        string TicketCode,
        string Title,
        string Category,
        string Department,
        string Ward,
        string Priority,
        string Status,
        string SlaStatus,
        int Upvotes,
        string Reporter,
        string AssignedOfficer,
        string AddressLandmark,
        string Latitude,
        string Longitude,
        string CreatedAtUtc,
        string SlaDueAtUtc,
        string ResolvedAtUtc,
        string CitizenRating
    );
}
