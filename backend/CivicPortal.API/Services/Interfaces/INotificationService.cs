using CivicPortal.API.DTOs;

namespace CivicPortal.API.Services.Interfaces;

public interface INotificationService
{
    Task CreateAsync(int userId, string title, string message, string type = "Info", int? issueId = null);
    Task NotifyAdminsAsync(string title, string message, string type = "Info", int? issueId = null);
    Task<IReadOnlyList<NotificationDto>> GetForUserAsync(int userId, int take = 30);
    Task<int> GetUnreadCountAsync(int userId);
    Task<bool> MarkAsReadAsync(int notificationId, int userId);
    Task<int> MarkAllAsReadAsync(int userId);
}
