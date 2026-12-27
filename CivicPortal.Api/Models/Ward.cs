using System.ComponentModel.DataAnnotations;

namespace CivicPortal.Api.Models;

public class Ward
{
    public int Id { get; set; }
    [Required, MaxLength(20)] public string WardNumber { get; set; } = string.Empty;
    [Required, MaxLength(100)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(80)] public string ZoneName { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}
