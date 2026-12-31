using CivicPortal.API.Models;
using Microsoft.EntityFrameworkCore;

namespace CivicPortal.API.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db)
    {
        if (!await db.Wards.AnyAsync())
        {
            db.Wards.AddRange(
                new Ward { WardNumber = "W-01", Name = "Central Market & Clock Tower", ZoneName = "Central Zone", CenterLatitude = 16.2359m, CenterLongitude = 80.0496m },
                new Ward { WardNumber = "W-02", Name = "Greenwood Avenue", ZoneName = "North Zone", CenterLatitude = 16.2400m, CenterLongitude = 80.0528m },
                new Ward { WardNumber = "W-03", Name = "Lakeside Colony", ZoneName = "East Zone", CenterLatitude = 16.2325m, CenterLongitude = 80.0560m },
                new Ward { WardNumber = "W-04", Name = "Industrial Estate", ZoneName = "South Zone", CenterLatitude = 16.2286m, CenterLongitude = 80.0440m },
                new Ward { WardNumber = "W-05", Name = "Old Town Heritage", ZoneName = "West Zone", CenterLatitude = 16.2378m, CenterLongitude = 80.0462m }
            );
            await db.SaveChangesAsync();
        }

        if (!await db.IssueCategories.AnyAsync())
        {
            db.IssueCategories.AddRange(
                new IssueCategory { Name = "Pothole", DepartmentName = "Roads & Highways", Description = "Road craters, broken asphalt, and sunken utility cuts", SlaHours = 48, IconClass = "bi-cone-striped", ColorHex = "#d97706" },
                new IssueCategory { Name = "Streetlight", DepartmentName = "Electrical & Lighting", Description = "Non-functional poles, dark stretches, and damaged wiring", SlaHours = 36, IconClass = "bi-lightbulb", ColorHex = "#eab308" },
                new IssueCategory { Name = "Garbage", DepartmentName = "Solid Waste Management", Description = "Overflowing dumpsters, missed collections, and illegal dumping", SlaHours = 24, IconClass = "bi-trash", ColorHex = "#16a34a" },
                new IssueCategory { Name = "Water Leak", DepartmentName = "Water Supply Board", Description = "Pipeline bursts, leaking valves, and supply contamination", SlaHours = 12, IconClass = "bi-droplet-fill", ColorHex = "#0284c7" },
                new IssueCategory { Name = "Drainage", DepartmentName = "Stormwater & Sewerage", Description = "Blocked culverts, sewage overflow, and missing manhole covers", SlaHours = 24, IconClass = "bi-water", ColorHex = "#4f46e5" },
                new IssueCategory { Name = "Fallen Tree", DepartmentName = "Parks & Horticulture", Description = "Uprooted trees, hazardous branches, and blocked walkways", SlaHours = 12, IconClass = "bi-tree-fill", ColorHex = "#059669" }
            );
            await db.SaveChangesAsync();
        }

        if (!await db.Users.AnyAsync())
        {
            var wards = await db.Wards.OrderBy(w => w.WardNumber).ToListAsync();
            db.Users.AddRange(
                new User { FullName = "Municipal Admin", Email = "admin@civic.gov", Phone = "9000000001", PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin@123"), Role = "Admin", Department = "Municipal Commissioner Office" },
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
            var wards = await db.Wards.OrderBy(w => w.WardNumber).ToListAsync();
            var cats = await db.IssueCategories.ToDictionaryAsync(c => c.Name);
            var admin = await db.Users.FirstAsync(u => u.Role == "Admin");
            var officers = await db.Users.Where(u => u.Role == "FieldOfficer").OrderBy(u => u.Email).ToListAsync();
            var citizens = await db.Users.Where(u => u.Role == "Citizen").OrderBy(u => u.Email).ToListAsync();
            var now = DateTime.UtcNow;

            var issues = new List<CivicIssue>
            {
                new() { TicketCode = "CIV-2026-0001", ReporterId = citizens[0].Id, WardId = wards[0].Id, CategoryId = cats["Pothole"].Id, Title = "Deep pothole near Clock Tower junction", Description = "Two-wheelers are skidding due to a 1-foot wide crater in the middle turning lane. Water collects here every evening making it invisible to commuters.", AddressLandmark = "Opp. Central Clock Tower", Latitude = 16.235900m, Longitude = 80.049600m, Priority = "High", Status = "InProgress", AssignedOfficerId = officers[0].Id, UpvoteCount = 3, CreatedAt = now.AddHours(-30), UpdatedAt = now.AddHours(-4), SlaDueAt = now.AddHours(6) },
                new() { TicketCode = "CIV-2026-0002", ReporterId = citizens[1].Id, WardId = wards[1].Id, CategoryId = cats["Water Leak"].Id, Title = "Main pipeline burst flooding Greenwood Road", Description = "Clean drinking water has been gushing out since morning, causing a severe traffic bottleneck and low pressure across adjacent homes.", AddressLandmark = "Greenwood Avenue 2nd Cross", Latitude = 16.239200m, Longitude = 80.052100m, Priority = "Critical", Status = "Assigned", AssignedOfficerId = officers[1].Id, UpvoteCount = 3, CreatedAt = now.AddHours(-15), UpdatedAt = now.AddHours(-10), SlaDueAt = now.AddHours(-3) },
                new() { TicketCode = "CIV-2026-0003", ReporterId = citizens[2].Id, WardId = wards[2].Id, CategoryId = cats["Streetlight"].Id, Title = "Four consecutive streetlights out near Lake Park", Description = "Entire pedestrian stretch beside Gate 2 is pitch dark after 7 PM, posing safety concerns for evening walkers and seniors.", AddressLandmark = "Lakeside Colony Gate 2", Latitude = 16.231500m, Longitude = 80.056000m, Priority = "Medium", Status = "Submitted", UpvoteCount = 2, CreatedAt = now.AddHours(-5), UpdatedAt = now.AddHours(-5), SlaDueAt = now.AddHours(31) },
                new() { TicketCode = "CIV-2026-0004", ReporterId = citizens[0].Id, WardId = wards[0].Id, CategoryId = cats["Garbage"].Id, Title = "Overflowing community dumpster behind market", Description = "Organic waste was not cleared for 3 days, causing foul odor and stray animal congestion around nearby produce shops.", AddressLandmark = "Central Vegetable Market Back Gate", Latitude = 16.234800m, Longitude = 80.048200m, Priority = "High", Status = "Resolved", AssignedOfficerId = officers[1].Id, UpvoteCount = 2, ResolutionNotes = "Compactor truck dispatched, bin cleared and area disinfected.", CreatedAt = now.AddHours(-40), UpdatedAt = now.AddHours(-18), SlaDueAt = now.AddHours(-16), ResolvedAt = now.AddHours(-18) },
                new() { TicketCode = "CIV-2026-0005", ReporterId = citizens[1].Id, WardId = wards[3].Id, CategoryId = cats["Drainage"].Id, Title = "Blocked stormwater drain overflowing onto street", Description = "Plastic debris and silt are choking the main culvert near the Industrial Estate entrance, backing up foul water onto the road.", AddressLandmark = "Plot 14, Industrial Estate", Latitude = 16.228000m, Longitude = 80.043000m, Priority = "High", Status = "Submitted", UpvoteCount = 1, CreatedAt = now.AddHours(-2), UpdatedAt = now.AddHours(-2), SlaDueAt = now.AddHours(16) },
                new() { TicketCode = "CIV-2026-0006", ReporterId = citizens[2].Id, WardId = wards[4].Id, CategoryId = cats["Fallen Tree"].Id, Title = "Large neem branch blocking Old Town lane", Description = "Heavy winds snapped a heavy branch resting dangerously on overhead utility cables and blocking emergency access.", AddressLandmark = "Old Town Temple Street", Latitude = 16.237500m, Longitude = 80.045500m, Priority = "Critical", Status = "Closed", AssignedOfficerId = officers[0].Id, UpvoteCount = 2, ResolutionNotes = "Horticulture and line crews safely removed the branch and restored cable clearance.", CreatedAt = now.AddDays(-4), UpdatedAt = now.AddDays(-3), SlaDueAt = now.AddDays(-4).AddHours(12), ResolvedAt = now.AddDays(-4).AddHours(6) },
                new() { TicketCode = "CIV-2026-0007", ReporterId = citizens[0].Id, WardId = wards[1].Id, CategoryId = cats["Pothole"].Id, Title = "Cracked asphalt near Greenwood School bus stop", Description = "School children face difficulty boarding buses safely due to uneven gravel and waterlogged depressions along the bay.", AddressLandmark = "Greenwood High School", Latitude = 16.240500m, Longitude = 80.053800m, Priority = "Medium", Status = "Assigned", AssignedOfficerId = officers[0].Id, UpvoteCount = 1, CreatedAt = now.AddHours(-10), UpdatedAt = now.AddHours(-8), SlaDueAt = now.AddHours(38) },
                new() { TicketCode = "CIV-2026-0008", ReporterId = citizens[1].Id, WardId = wards[2].Id, CategoryId = cats["Garbage"].Id, Title = "Construction debris dumped on lakeside footpath", Description = "Unclaimed concrete rubble and tile shards are obstructing the pedestrian jogging track along the east bank.", AddressLandmark = "Lakeside East Walk", Latitude = 16.232800m, Longitude = 80.057500m, Priority = "Low", Status = "Submitted", UpvoteCount = 1, CreatedAt = now.AddHours(-34), UpdatedAt = now.AddHours(-34), SlaDueAt = now.AddHours(-4) },
                new() { TicketCode = "CIV-2026-0009", ReporterId = citizens[2].Id, WardId = wards[0].Id, CategoryId = cats["Streetlight"].Id, Title = "Flickering sodium lamp at Bus Stand exit", Description = "Constant strobing overhead light distracts outgoing buses and drivers during night rush hour.", AddressLandmark = "RTC Bus Stand Out-Gate", Latitude = 16.236400m, Longitude = 80.050400m, Priority = "Medium", Status = "Resolved", AssignedOfficerId = officers[0].Id, UpvoteCount = 1, ResolutionNotes = "Replaced faulty ballast and upgraded fixture to 90W LED.", CreatedAt = now.AddDays(-2), UpdatedAt = now.AddDays(-1), SlaDueAt = now.AddDays(-2).AddHours(36), ResolvedAt = now.AddDays(-1) },
                new() { TicketCode = "CIV-2026-0010", ReporterId = citizens[0].Id, WardId = wards[3].Id, CategoryId = cats["Water Leak"].Id, Title = "Valve box leaking near South Zone substation", Description = "Steady pressurized seepage eroding the road shoulder right next to the electrical transformer plinth.", AddressLandmark = "South Zone Substation", Latitude = 16.229100m, Longitude = 80.044800m, Priority = "High", Status = "InProgress", AssignedOfficerId = officers[1].Id, UpvoteCount = 2, CreatedAt = now.AddHours(-8), UpdatedAt = now.AddHours(-3), SlaDueAt = now.AddHours(2) },
                new() { TicketCode = "CIV-2026-0011", ReporterId = citizens[1].Id, WardId = wards[4].Id, CategoryId = cats["Drainage"].Id, Title = "Missing manhole cover on Heritage Bazaar lane", Description = "Open sewer pit poses severe fall hazard for shoppers and cyclists at night. Currently marked with makeshift bricks.", AddressLandmark = "Heritage Bazaar North", Latitude = 16.238100m, Longitude = 80.046800m, Priority = "Critical", Status = "Submitted", UpvoteCount = 3, CreatedAt = now.AddHours(-1), UpdatedAt = now.AddHours(-1), SlaDueAt = now.AddHours(11) },
                new() { TicketCode = "CIV-2026-0012", ReporterId = citizens[2].Id, WardId = wards[2].Id, CategoryId = cats["Pothole"].Id, Title = "Uneven road patch near Lakeside Pharmacy", Description = "Road trenched for underground fiber cable work was loosely refilled and subsided after rain.", AddressLandmark = "Lakeside Main Pharmacy", Latitude = 16.233300m, Longitude = 80.054900m, Priority = "Medium", Status = "Closed", AssignedOfficerId = officers[0].Id, UpvoteCount = 1, ResolutionNotes = "Sub-base compacted and hot-mix asphalt layer laid flush with road.", CreatedAt = now.AddDays(-5), UpdatedAt = now.AddDays(-4), SlaDueAt = now.AddDays(-3), ResolvedAt = now.AddDays(-4) }
            };

            db.CivicIssues.AddRange(issues);
            await db.SaveChangesAsync();

            // Seed status histories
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

                if (issue.Status is "Assigned" or "InProgress" or "Resolved" or "Closed")
                {
                    db.IssueStatusHistory.Add(new IssueStatusHistory
                    {
                        IssueId = issue.Id,
                        OldStatus = "Submitted",
                        NewStatus = "Assigned",
                        ChangedByUserId = admin.Id,
                        Notes = "Assigned to ward field officer for inspection.",
                        ChangedAt = issue.CreatedAt.AddHours(1)
                    });
                }

                if (issue.Status is "InProgress" or "Resolved" or "Closed")
                {
                    db.IssueStatusHistory.Add(new IssueStatusHistory
                    {
                        IssueId = issue.Id,
                        OldStatus = "Assigned",
                        NewStatus = "InProgress",
                        ChangedByUserId = issue.AssignedOfficerId ?? admin.Id,
                        Notes = "Field crew dispatched to site.",
                        ChangedAt = issue.CreatedAt.AddHours(2)
                    });
                }

                if (issue.Status is "Resolved" or "Closed")
                {
                    db.IssueStatusHistory.Add(new IssueStatusHistory
                    {
                        IssueId = issue.Id,
                        OldStatus = "InProgress",
                        NewStatus = "Resolved",
                        ChangedByUserId = issue.AssignedOfficerId ?? admin.Id,
                        Notes = issue.ResolutionNotes ?? "Work completed and verified on site.",
                        ChangedAt = issue.ResolvedAt ?? issue.UpdatedAt
                    });
                }

                if (issue.Status == "Closed")
                {
                    db.IssueStatusHistory.Add(new IssueStatusHistory
                    {
                        IssueId = issue.Id,
                        OldStatus = "Resolved",
                        NewStatus = "Closed",
                        ChangedByUserId = issue.ReporterId,
                        Notes = "Verified and closed by citizen.",
                        ChangedAt = (issue.ResolvedAt ?? issue.UpdatedAt).AddHours(6)
                    });
                }
            }

            // Seed realistic votes matching upvote counts
            var voteMap = new (int idx, int[] cIdxs)[]
            {
                (0, [0, 1, 2]), (1, [0, 1, 2]), (2, [0, 2]), (3, [0, 1]),
                (4, [1]), (5, [0, 2]), (6, [0]), (7, [1]),
                (8, [2]), (9, [0, 1]), (10, [0, 1, 2]), (11, [2])
            };
            foreach (var (idx, cIdxs) in voteMap)
            {
                foreach (var ci in cIdxs)
                {
                    db.IssueVotes.Add(new IssueVote
                    {
                        IssueId = issues[idx].Id,
                        UserId = citizens[ci].Id,
                        CreatedAt = issues[idx].CreatedAt.AddMinutes(30 * (ci + 1))
                    });
                }
            }

            // Seed comments
            db.IssueComments.AddRange(
                new IssueComment { IssueId = issues[0].Id, UserId = officers[0].Id, Content = "Cold-mix patch crew has cordoned the lane. Asphalt laying scheduled for today afternoon.", IsInternalNote = false, CreatedAt = now.AddHours(-6) },
                new IssueComment { IssueId = issues[0].Id, UserId = citizens[0].Id, Content = "Thank you! Please ensure the adjacent grate is kept level too.", IsInternalNote = false, CreatedAt = now.AddHours(-4) },
                new IssueComment { IssueId = issues[1].Id, UserId = officers[1].Id, Content = "Main valve isolation requested from North Zone pump house.", IsInternalNote = true, CreatedAt = now.AddHours(-9) },
                new IssueComment { IssueId = issues[3].Id, UserId = citizens[0].Id, Content = "Area looks spotless now, appreciate the quick turnaround.", IsInternalNote = false, CreatedAt = now.AddHours(-16) }
            );

            // Seed feedback ratings
            db.FeedbackRatings.AddRange(
                new FeedbackRating { IssueId = issues[5].Id, CitizenId = citizens[2].Id, Stars = 5, FeedbackText = "Very rapid emergency response before anyone got hurt!", SubmittedAt = now.AddDays(-3) },
                new FeedbackRating { IssueId = issues[11].Id, CitizenId = citizens[2].Id, Stars = 4, FeedbackText = "Smooth patch work, took a day longer than expected.", SubmittedAt = now.AddDays(-3).AddHours(-12) }
            );

            // Seed notifications
            db.Notifications.AddRange(
                new Notification { UserId = citizens[0].Id, IssueId = issues[0].Id, Title = "Work In Progress", Message = "Field officer Ravi Kumar started work on CIV-2026-0001.", Type = "StatusChange", IsRead = false, CreatedAt = now.AddHours(-6) },
                new Notification { UserId = citizens[0].Id, IssueId = issues[3].Id, Title = "Issue Resolved", Message = "CIV-2026-0004 has been resolved. Please rate the resolution quality.", Type = "Resolution", IsRead = false, CreatedAt = now.AddHours(-18) },
                new Notification { UserId = officers[0].Id, IssueId = issues[6].Id, Title = "New Assignment", Message = "You were assigned CIV-2026-0007 (Cracked asphalt near Greenwood School).", Type = "Assignment", IsRead = false, CreatedAt = now.AddHours(-8) },
                new Notification { UserId = officers[1].Id, IssueId = issues[1].Id, Title = "SLA Overdue Alert", Message = "CIV-2026-0002 has exceeded its SLA target and requires immediate action.", Type = "SlaAlert", IsRead = false, CreatedAt = now.AddHours(-2) }
            );

            await db.SaveChangesAsync();
        }
    }
}
