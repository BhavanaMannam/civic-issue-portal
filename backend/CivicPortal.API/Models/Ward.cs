using System.ComponentModel.DataAnnotations;

namespace CivicPortal.API.Models;

public class Ward
{
    public int Id { get; set; }

    [Required, MaxLength(20)]
    public string WardNumber { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(80)]
    public string ZoneName { get; set; } = string.Empty;

    public decimal? CenterLatitude { get; set; }
    public decimal? CenterLongitude { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<CivicIssue> Issues { get; set; } = new List<CivicIssue>();
}
