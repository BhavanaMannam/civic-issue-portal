using CivicPortal.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace CivicPortal.Api.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db)
    {
        await db.Database.EnsureCreatedAsync();

        if (!await db.Wards.AnyAsync())
        {
            db.Wards.AddRange(
                new Ward { WardNumber = "W-01", Name = "Central Market & Clock Tower", ZoneName = "Central Zone" },
                new Ward { WardNumber = "W-02", Name = "Greenwood Avenue", ZoneName = "North Zone" },
                new Ward { WardNumber = "W-03", Name = "Lakeside Colony", ZoneName = "East Zone" },
                new Ward { WardNumber = "W-04", Name = "Industrial Estate", ZoneName = "South Zone" },
                new Ward { WardNumber = "W-05", Name = "Old Town Heritage", ZoneName = "West Zone" }
            );
            await db.SaveChangesAsync();
        }

        if (!await db.IssueCategories.AnyAsync())
        {
            db.IssueCategories.AddRange(
                new IssueCategory { Name = "Pothole", DepartmentName = "Roads & Highways", SlaHours = 48, IconClass = "bi-cone-striped" },
                new IssueCategory { Name = "Streetlight", DepartmentName = "Electrical & Lighting", SlaHours = 36, IconClass = "bi-lightbulb" },
                new IssueCategory { Name = "Garbage", DepartmentName = "Solid Waste Management", SlaHours = 24, IconClass = "bi-trash" },
                new IssueCategory { Name = "Water Leak", DepartmentName = "Water Supply Board", SlaHours = 12, IconClass = "bi-droplet-fill" },
                new IssueCategory { Name = "Drainage", DepartmentName = "Stormwater & Sewerage", SlaHours = 24, IconClass = "bi-water" },
                new IssueCategory { Name = "Fallen Tree", DepartmentName = "Parks & Horticulture", SlaHours = 12, IconClass = "bi-tree-fill" }
            );
            await db.SaveChangesAsync();
        }

        if (!await db.Users.AnyAsync())
        {
            var wards = await db.Wards.ToListAsync();
            db.Users.AddRange(
                new User { FullName = "Municipal Admin", Email = "admin@civic.gov", Phone = "9000000001", PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin@123"), Role = "Admin" },
                new User { FullName = "Ravi Kumar", Email = "officer1@civic.gov", Phone = "9000000002", PasswordHash = BCrypt.Net.BCrypt.HashPassword("Officer@123"), Role = "FieldOfficer", Department = "Roads & Highways" },
                new User { FullName = "Meena Nair", Email = "officer2@civic.gov", Phone = "9000000003", PasswordHash = BCrypt.Net.BCrypt.HashPassword("Officer@123"), Role = "FieldOfficer", Department = "Water Supply Board" },
                new User { FullName = "Ananya Sharma", Email = "citizen1@civic.com", Phone = "9000000004", PasswordHash = BCrypt.Net.BCrypt.HashPassword("Citizen@123"), Role = "Citizen", WardId = wards[0].Id },
                new User { FullName = "Karthik Reddy", Email = "citizen2@civic.com", Phone = "9000000005", PasswordHash = BCrypt.Net.BCrypt.HashPassword("Citizen@123"), Role = "Citizen", WardId = wards[1].Id },
                new User { FullName = "Priya Menon", Email = "citizen3@civic.com", Phone = "9000000006", PasswordHash = BCrypt.Net.BCrypt.HashPassword("Citizen@123"), Role = "Citizen", WardId = wards[2].Id }
            );
            await db.SaveChangesAsync();
        }

        if (!await db.CivicIssues.AnyAsync())
        {
            var wards = await db.Wards.ToListAsync();
            var cats = await db.IssueCategories.ToDictionaryAsync(c => c.Name);
            var admin = await db.Users.FirstAsync(u => u.Role == "Admin");
            var officers = await db.Users.Where(u => u.Role == "FieldOfficer").ToListAsync();
            var citizens = await db.Users.Where(u => u.Role == "Citizen").ToListAsync();
            var now = DateTime.UtcNow;

            var issues = new List<CivicIssue>
            {
                new() { TicketCode = "CIV-2026-0001", ReporterId = citizens[0].Id, WardId = wards[0].Id, CategoryId = cats["Pothole"].Id, Title = "Deep pothole near Clock Tower junction", Description = "Two-wheelers skidding due to a 1-foot wide crater in the middle lane.", AddressLandmark = "Opp. Central Clock Tower", Latitude = 16.2359m, Longitude = 80.0496m, Priority = "High", Status = "InProgress", AssignedOfficerId = officers[0].Id, UpvoteCount = 14, CreatedAt = now.AddHours(-30), SlaDueAt = now.AddHours(18) },
                new() { TicketCode = "CIV-2026-0002", ReporterId = citizens[1].Id, WardId = wards[1].Id, CategoryId = cats["Water Leak"].Id, Title = "Main pipeline burst flooding Greenwood Road", Description = "Clean drinking water gushing out since morning, causing traffic bottleneck.", AddressLandmark = "Greenwood Avenue 2nd Cross", Latitude = 16.2392m, Longitude = 80.0521m, Priority = "Critical", Status = "Assigned", AssignedOfficerId = officers[1].Id, UpvoteCount = 22, CreatedAt = now.AddHours(-15), SlaDueAt = now.AddHours(-3) }, // Overdue!
                new() { TicketCode = "CIV-2026-0003", ReporterId = citizens[2].Id, WardId = wards[2].Id, CategoryId = cats["Streetlight"].Id, Title = "Four consecutive streetlights out near Lake Park", Description = "Entire stretch is pitch dark after 7 PM, unsafe for pedestrians.", AddressLandmark = "Lakeside Colony Gate 2", Latitude = 16.2315m, Longitude = 80.0560m, Priority = "Medium", Status = "Submitted", UpvoteCount = 7, CreatedAt = now.AddHours(-5), SlaDueAt = now.AddHours(31) },
                new() { TicketCode = "CIV-2026-0004", ReporterId = citizens[0].Id, WardId = wards[0].Id, CategoryId = cats["Garbage"].Id, Title = "Overflowing community dumpster behind market", Description = "Garbage not cleared for 3 days, foul smell spreading to nearby shops.", AddressLandmark = "Central Vegetable Market Back Gate", Latitude = 16.2348m, Longitude = 80.0482m, Priority = "High", Status = "Resolved", AssignedOfficerId = officers[1].Id, UpvoteCount = 11, CreatedAt = now.AddHours(-40), SlaDueAt = now.AddHours(-16), ResolvedAt = now.AddHours(-18) },
                new() { TicketCode = "CIV-2026-0005", ReporterId = citizens[1].Id, WardId = wards[3].Id, CategoryId = cats["Drainage"].Id, Title = "Blocked stormwater drain overflowing onto street", Description = "Plastic debris choking the culvert near Industrial Estate entrance.", AddressLandmark = "Plot 14, Industrial Estate", Latitude = 16.2280m, Longitude = 80.0430m, Priority = "High", Status = "Submitted", UpvoteCount = 9, CreatedAt = now.AddHours(-2), SlaDueAt = now.AddHours(22) },
                new() { TicketCode = "CIV-2026-0006", ReporterId = citizens[2].Id, WardId = wards[4].Id, CategoryId = cats["Fallen Tree"].Id, Title = "Large neem branch blocking Old Town lane", Description = "Heavy wind broke a large branch resting on overhead cables.", AddressLandmark = "Old Town Temple Street", Latitude = 16.2375m, Longitude = 80.0455m, Priority = "Critical", Status = "Closed", AssignedOfficerId = officers[0].Id, UpvoteCount = 18, CreatedAt = now.AddDays(-4), SlaDueAt = now.AddDays(-4).AddHours(12), ResolvedAt = now.AddDays(-4).AddHours(6) },
                new() { TicketCode = "CIV-2026-0007", ReporterId = citizens[0].Id, WardId = wards[1].Id, CategoryId = cats["Pothole"].Id, Title = "Cracked asphalt near Greenwood School bus stop", Description = "School children face difficulty boarding buses due to waterlogged pits.", AddressLandmark = "Greenwood High School", Latitude = 16.2405m, Longitude = 80.0538m, Priority = "Medium", Status = "Assigned", AssignedOfficerId = officers[0].Id, UpvoteCount = 6, CreatedAt = now.AddHours(-10), SlaDueAt = now.AddHours(38) },
                new() { TicketCode = "CIV-2026-0008", ReporterId = citizens[1].Id, WardId = wards[2].Id, CategoryId = cats["Garbage"].Id, Title = "Construction debris dumped on lakeside footpath", Description = "Unclaimed rubble blocking pedestrian walkway.", AddressLandmark = "Lakeside East Walk", Latitude = 16.2328m, Longitude = 80.0575m, Priority = "Low", Status = "Submitted", UpvoteCount = 3, CreatedAt = now.AddHours(-28), SlaDueAt = now.AddHours(-4) }, // Overdue!
                new() { TicketCode = "CIV-2026-0009", ReporterId = citizens[2].Id, WardId = wards[0].Id, CategoryId = cats["Streetlight"].Id, Title = "Flickering sodium lamp at Bus Stand exit", Description = "Constant strobing light distracting drivers at night.", AddressLandmark = "RTC Bus Stand Out-Gate", Latitude = 16.2364m, Longitude = 80.0504m, Priority = "Medium", Status = "Resolved", AssignedOfficerId = officers[0].Id, UpvoteCount = 5, CreatedAt = now.AddDays(-2), SlaDueAt = now.AddDays(-2).AddHours(36), ResolvedAt = now.AddDays(-1) },
                new() { TicketCode = "CIV-2026-0010", ReporterId = citizens[0].Id, WardId = wards[3].Id, CategoryId = cats["Water Leak"].Id, Title = "Valve box leaking near South Zone substation", Description = "Steady water seepage eroding road shoulder.", AddressLandmark = "South Zone Substation", Latitude = 16.2291m, Longitude = 80.0448m, Priority = "High", Status = "InProgress", AssignedOfficerId = officers[1].Id, UpvoteCount = 8, CreatedAt = now.AddHours(-8), SlaDueAt = now.AddHours(4) },
                new() { TicketCode = "CIV-2026-0011", ReporterId = citizens[1].Id, WardId = wards[4].Id, CategoryId = cats["Drainage"].Id, Title = "Missing manhole cover on Heritage Bazaar lane", Description = "Open sewer pit poses severe hazard at night.", AddressLandmark = "Heritage Bazaar North", Latitude = 16.2381m, Longitude = 80.0468m, Priority = "Critical", Status = "Submitted", UpvoteCount = 25, CreatedAt = now.AddHours(-1), SlaDueAt = now.AddHours(23) },
                new() { TicketCode = "CIV-2026-0012", ReporterId = citizens[2].Id, WardId = wards[2].Id, CategoryId = cats["Pothole"].Id, Title = "Uneven road patch near Lakeside Pharmacy", Description = "Road dug up for cable work and left unpaved.", AddressLandmark = "Lakeside Main Pharmacy", Latitude = 16.2333m, Longitude = 80.0549m, Priority = "Medium", Status = "Closed", AssignedOfficerId = officers[0].Id, UpvoteCount = 4, CreatedAt = now.AddDays(-5), SlaDueAt = now.AddDays(-3), ResolvedAt = now.AddDays(-4) }
            };

            db.CivicIssues.AddRange(issues);
            await db.SaveChangesAsync();

            foreach (var issue in issues)
            {
                db.IssueStatusHistory.Add(new IssueStatusHistory
                {
                    IssueId = issue.Id,
                    OldStatus = null,
                    NewStatus = "Submitted",
                    ChangedByUserId = issue.ReporterId,
                    Notes = "Issue reported by citizen.",
                    ChangedAt = issue.CreatedAt
                });

                if (issue.Status != "Submitted")
                {
                    db.IssueStatusHistory.Add(new IssueStatusHistory
                    {
                        IssueId = issue.Id,
                        OldStatus = "Submitted",
                        NewStatus = issue.Status,
                        ChangedByUserId = admin.Id,
                        Notes = $"Workflow updated to {issue.Status}.",
                        ChangedAt = issue.CreatedAt.AddHours(1)
                    });
                }
            }
            await db.SaveChangesAsync();
        }
    }
}
