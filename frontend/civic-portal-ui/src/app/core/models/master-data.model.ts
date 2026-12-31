export interface Ward {
  id: number;
  wardNumber: string;
  name: string;
  zoneName: string;
  centerLatitude?: number | null;
  centerLongitude?: number | null;
  isActive: boolean;
  openIssueCount: number;
}

export interface CreateWardRequest {
  wardNumber: string;
  name: string;
  zoneName: string;
  centerLatitude?: number | null;
  centerLongitude?: number | null;
}

export interface IssueCategory {
  id: number;
  name: string;
  departmentName: string;
  description?: string | null;
  slaHours: number;
  iconClass: string;
  colorHex: string;
  isActive: boolean;
  openIssueCount: number;
}

export interface CreateCategoryRequest {
  name: string;
  departmentName: string;
  description?: string | null;
  slaHours: number;
  iconClass: string;
  colorHex: string;
}

export interface UpdateCategoryRequest extends CreateCategoryRequest {
  isActive: boolean;
}

export interface NotificationItem {
  id: number;
  issueId?: number | null;
  ticketCode?: string | null;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface AdminAnalytics {
  totalIssues: number;
  openIssues: number;
  inProgressIssues: number;
  resolvedIssues: number;
  closedIssues: number;
  overdueIssues: number;
  atRiskIssues: number;
  unassignedIssues: number;
  slaCompliancePercent: number;
  averageResolutionHours: number;
  averageCitizenRating: number;
  totalRatings: number;
  byStatus: BreakdownItem[];
  byCategory: BreakdownItem[];
  byWard: BreakdownItem[];
  byPriority: BreakdownItem[];
  officerPerformance: OfficerPerformance[];
  last14DaysTrend: DailyTrend[];
}

export interface BreakdownItem {
  label: string;
  count: number;
  overdueCount: number;
  resolvedCount: number;
  colorHex?: string | null;
}

export interface OfficerPerformance {
  officerId: number;
  officerName: string;
  department: string;
  activeCount: number;
  resolvedCount: number;
  overdueCount: number;
  avgResolutionHours: number;
  avgRating: number;
}

export interface DailyTrend {
  date: string;
  reported: number;
  resolved: number;
}
