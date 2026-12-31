using CivicPortal.API.Models;

namespace CivicPortal.API.Services.Interfaces;

public interface ICsvExportService
{
    byte[] ExportIssuesCsv(IEnumerable<CivicIssue> issues);
}
