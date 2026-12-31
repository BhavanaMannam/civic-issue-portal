using System.ComponentModel.DataAnnotations;

namespace CivicPortal.API.Models;

public class IssueCategory
{
    public int Id { get; set; }

    [Required, MaxLength(80)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string DepartmentName { get; set; } = string.Empty;

    [MaxLength(250)]
    public string? Description { get; set; }

    public int SlaHours { get; set; } = 48;

    [MaxLength(60)]
    public string IconClass { get; set; } = "bi-exclamation-circle";

    [MaxLength(20)]
    public string ColorHex { get; set; } = "#0d6efd";

    public bool IsActive { get; set; } = true;

    public ICollection<CivicIssue> Issues { get; set; } = new List<CivicIssue>();
}
