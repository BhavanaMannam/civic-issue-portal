using System.Security.Claims;
using CivicPortal.API.DTOs;
using CivicPortal.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CivicPortal.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class NotificationsController(INotificationService notificationService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<NotificationDto>>> GetMine([FromQuery] int take = 30)
    {
        return Ok(await notificationService.GetForUserAsync(GetUserId(), take));
    }

    [HttpGet("unread-count")]
    public async Task<ActionResult<UnreadCountDto>> GetUnreadCount()
    {
        return Ok(new UnreadCountDto(await notificationService.GetUnreadCountAsync(GetUserId())));
    }

    [HttpPatch("{id:int}/read")]
    public async Task<IActionResult> MarkAsRead(int id)
    {
        var updated = await notificationService.MarkAsReadAsync(id, GetUserId());
        return updated ? NoContent() : NotFound();
    }

    [HttpPost("read-all")]
    public async Task<IActionResult> MarkAllAsRead()
    {
        var count = await notificationService.MarkAllAsReadAsync(GetUserId());
        return Ok(new { markedRead = count });
    }

    private int GetUserId() =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
            ? id
            : throw new UnauthorizedAccessException("Invalid user token.");
}
