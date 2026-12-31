using CivicPortal.API.Data;
using CivicPortal.API.DTOs;
using CivicPortal.API.Models;
using CivicPortal.API.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CivicPortal.API.Services;

public class NotificationService(AppDbContext db) : INotificationService
{
    public async Task CreateAsync(int userId, string title, string message, string type = "Info", int? issueId = null)
    {
        db.Notifications.Add(new Notification
        {
            UserId = userId,
            IssueId = issueId,
            Title = title.Length > 120 ? title[..120] : title,
            Message = message.Length > 500 ? message[..500] : message,
            Type = type,
            IsRead = false,
            CreatedAt = DateTime.UtcNow
        });

        await db.SaveChangesAsync();
    }

    public async Task NotifyAdminsAsync(string title, string message, string type = "Info", int? issueId = null)
    {
        var adminIds = await db.Users
            .AsNoTracking()
            .Where(u => u.Role == "Admin" && u.IsActive)
            .Select(u => u.Id)
            .ToListAsync();

        if (adminIds.Count == 0) return;

        var now = DateTime.UtcNow;
        var truncatedTitle = title.Length > 120 ? title[..120] : title;
        var truncatedMessage = message.Length > 500 ? message[..500] : message;

        foreach (var adminId in adminIds)
        {
            db.Notifications.Add(new Notification
            {
                UserId = adminId,
                IssueId = issueId,
                Title = truncatedTitle,
                Message = truncatedMessage,
                Type = type,
                IsRead = false,
                CreatedAt = now
            });
        }

        await db.SaveChangesAsync();
    }

    public async Task<IReadOnlyList<NotificationDto>> GetForUserAsync(int userId, int take = 30)
    {
        return await db.Notifications
            .AsNoTracking()
            .Include(n => n.Issue)
            .Where(n => n.UserId == userId)
            .OrderByDescending(n => n.CreatedAt)
            .Take(Math.Clamp(take, 1, 100))
            .Select(n => new NotificationDto(
                n.Id,
                n.IssueId,
                n.Issue != null ? n.Issue.TicketCode : null,
                n.Title,
                n.Message,
                n.Type,
                n.IsRead,
                n.CreatedAt
            ))
            .ToListAsync();
    }

    public async Task<int> GetUnreadCountAsync(int userId) =>
        await db.Notifications.CountAsync(n => n.UserId == userId && !n.IsRead);

    public async Task<bool> MarkAsReadAsync(int notificationId, int userId)
    {
        var notification = await db.Notifications
            .FirstOrDefaultAsync(n => n.Id == notificationId && n.UserId == userId);

        if (notification is null) return false;
        if (!notification.IsRead)
        {
            notification.IsRead = true;
            await db.SaveChangesAsync();
        }
        return true;
    }

    public async Task<int> MarkAllAsReadAsync(int userId)
    {
        var unread = await db.Notifications
            .Where(n => n.UserId == userId && !n.IsRead)
            .ToListAsync();

        if (unread.Count == 0) return 0;

        foreach (var n in unread)
        {
            n.IsRead = true;
        }
        await db.SaveChangesAsync();
        return unread.Count;
    }
}
