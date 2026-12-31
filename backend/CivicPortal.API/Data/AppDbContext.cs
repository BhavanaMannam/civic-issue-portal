using CivicPortal.API.Models;
using Microsoft.EntityFrameworkCore;

namespace CivicPortal.API.Data;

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
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasIndex(u => u.Email).IsUnique();
            entity.HasOne(u => u.Ward)
                .WithMany()
                .HasForeignKey(u => u.WardId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Ward>(entity =>
        {
            entity.HasIndex(w => w.WardNumber).IsUnique();
            entity.Property(w => w.CenterLatitude).HasColumnType("decimal(9,6)");
            entity.Property(w => w.CenterLongitude).HasColumnType("decimal(9,6)");
        });

        modelBuilder.Entity<IssueCategory>(entity =>
        {
            entity.HasIndex(c => c.Name).IsUnique();
        });

        modelBuilder.Entity<CivicIssue>(entity =>
        {
            entity.HasIndex(i => i.TicketCode).IsUnique();
            entity.HasIndex(i => new { i.WardId, i.CategoryId, i.Status });
            entity.HasIndex(i => i.SlaDueAt);
            entity.HasIndex(i => i.CreatedAt);

            entity.HasOne(i => i.Reporter)
                .WithMany()
                .HasForeignKey(i => i.ReporterId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(i => i.AssignedOfficer)
                .WithMany()
                .HasForeignKey(i => i.AssignedOfficerId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(i => i.Ward)
                .WithMany(w => w.Issues)
                .HasForeignKey(i => i.WardId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(i => i.Category)
                .WithMany(c => c.Issues)
                .HasForeignKey(i => i.CategoryId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(i => i.ParentIssue)
                .WithMany(p => p.DuplicateIssues)
                .HasForeignKey(i => i.ParentIssueId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<IssueStatusHistory>(entity =>
        {
            entity.HasOne(h => h.Issue)
                .WithMany(i => i.StatusHistory)
                .HasForeignKey(h => h.IssueId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(h => h.ChangedByUser)
                .WithMany()
                .HasForeignKey(h => h.ChangedByUserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<IssueVote>(entity =>
        {
            entity.HasKey(v => new { v.IssueId, v.UserId });

            entity.HasOne(v => v.Issue)
                .WithMany(i => i.Votes)
                .HasForeignKey(v => v.IssueId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(v => v.User)
                .WithMany()
                .HasForeignKey(v => v.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<IssueComment>(entity =>
        {
            entity.HasOne(c => c.Issue)
                .WithMany(i => i.Comments)
                .HasForeignKey(c => c.IssueId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(c => c.User)
                .WithMany()
                .HasForeignKey(c => c.UserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<FeedbackRating>(entity =>
        {
            entity.HasIndex(f => f.IssueId).IsUnique();

            entity.HasOne(f => f.Issue)
                .WithOne(i => i.FeedbackRating)
                .HasForeignKey<FeedbackRating>(f => f.IssueId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(f => f.Citizen)
                .WithMany()
                .HasForeignKey(f => f.CitizenId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Notification>(entity =>
        {
            entity.HasIndex(n => new { n.UserId, n.IsRead, n.CreatedAt });

            entity.HasOne(n => n.User)
                .WithMany(u => u.Notifications)
                .HasForeignKey(n => n.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(n => n.Issue)
                .WithMany()
                .HasForeignKey(n => n.IssueId)
                .OnDelete(DeleteBehavior.SetNull);
        });
    }
}
