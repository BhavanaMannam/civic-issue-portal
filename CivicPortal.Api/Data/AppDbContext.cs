using CivicPortal.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace CivicPortal.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Ward> Wards => Set<Ward>();
    public DbSet<IssueCategory> IssueCategories => Set<IssueCategory>();
    public DbSet<CivicIssue> CivicIssues => Set<CivicIssue>();
    public DbSet<IssueStatusHistory> IssueStatusHistory => Set<IssueStatusHistory>();
    public DbSet<IssueVote> IssueVotes => Set<IssueVote>();
    public DbSet<IssueComment> IssueComments => Set<IssueComment>();
    public DbSet<FeedbackRating> FeedbackRatings => Set<FeedbackRating>();
    public DbSet<Notification> Notifications => Set<Notification>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>().HasIndex(u => u.Email).IsUnique();
        modelBuilder.Entity<Ward>().HasIndex(w => w.WardNumber).IsUnique();
        modelBuilder.Entity<IssueCategory>().HasIndex(c => c.Name).IsUnique();

        modelBuilder.Entity<CivicIssue>(entity =>
        {
            entity.HasIndex(i => i.TicketCode).IsUnique();
            entity.HasIndex(i => new { i.WardId, i.CategoryId, i.Status });
            entity.HasIndex(i => i.SlaDueAt);

            entity.HasOne(i => i.Reporter)
                .WithMany()
                .HasForeignKey(i => i.ReporterId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(i => i.AssignedOfficer)
                .WithMany()
                .HasForeignKey(i => i.AssignedOfficerId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<IssueVote>().HasKey(v => new { v.IssueId, v.UserId });
        modelBuilder.Entity<FeedbackRating>().HasIndex(f => f.IssueId).IsUnique();
    }
}
