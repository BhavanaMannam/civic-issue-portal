using System.ComponentModel.DataAnnotations;

namespace CivicPortal.Api.Models;

public class IssueCategory
{
    public int Id { get; set; }
    [Required, MaxLength(80)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(80)] public string DepartmentName { get; set; } = string.Empty;
    public int SlaHours { get; set; } = 48;
    [MaxLength(50)] public string IconClass { get; set; } = "bi-exclamation-circle";
    public bool IsActive { get; set; } = true;
}
