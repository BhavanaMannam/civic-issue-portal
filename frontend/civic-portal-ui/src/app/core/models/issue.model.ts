export type IssueStatus =
  | 'Submitted'
  | 'Triaged'
  | 'Assigned'
  | 'InProgress'
  | 'Resolved'
  | 'Closed'
  | 'Reopened'
  | 'Duplicate'
  | 'Rejected';

export type IssuePriority = 'Low' | 'Medium' | 'High' | 'Critical';

export type SlaStatus = 'OnTrack' | 'AtRisk' | 'Overdue' | 'Met' | 'Breached' | 'Cancelled';

export interface IssueSummary {
  id: number;
  ticketCode: string;
  title: string;
  description: string;
  addressLandmark: string;
  wardId: number;
  wardNumber: string;
  wardName: string;
  categoryId: number;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  departmentName: string;
  priority: IssuePriority;
  status: IssueStatus;
  evidencePhotoUrl?: string | null;
  resolutionPhotoUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  upvoteCount: number;
  hasUpvoted: boolean;
  commentCount: number;
  parentIssueId?: number | null;
  reporterId: number;
  reporterName: string;
  assignedOfficerId?: number | null;
  assignedOfficerName?: string | null;
  slaDueAt: string;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  slaStatus: SlaStatus;
  slaRemainingHours: number;
  isOverdue: boolean;
}

export interface IssueDetail {
  issue: IssueSummary;
  resolutionNotes?: string | null;
  statusHistory: StatusHistoryItem[];
  comments: IssueComment[];
  feedback?: FeedbackItem | null;
  duplicates: LinkedDuplicate[];
  allowedNextStatuses: string[];
}

export interface StatusHistoryItem {
  id: number;
  oldStatus?: string | null;
  newStatus: string;
  changedByName: string;
  changedByRole: string;
  notes?: string | null;
  changedAt: string;
}

export interface IssueComment {
  id: number;
  userId: number;
  authorName: string;
  authorRole: string;
  content: string;
  isInternalNote: boolean;
  createdAt: string;
}

export interface FeedbackItem {
  id: number;
  stars: number;
  feedbackText?: string | null;
  citizenName: string;
  submittedAt: string;
}

export interface LinkedDuplicate {
  id: number;
  ticketCode: string;
  title: string;
  status: string;
  createdAt: string;
}

export interface IssueMapMarker {
  id: number;
  ticketCode: string;
  title: string;
  status: string;
  priority: string;
  categoryName: string;
  categoryColor: string;
  wardNumber: string;
  latitude: number;
  longitude: number;
  slaStatus: SlaStatus;
  isOverdue: boolean;
  upvoteCount: number;
}

export interface DuplicateCandidate {
  id: number;
  ticketCode: string;
  title: string;
  status: string;
  addressLandmark: string;
  upvoteCount: number;
  similarityScore: number;
  distanceMeters?: number | null;
  createdAt: string;
}

export interface DuplicateCheckRequest {
  wardId: number;
  categoryId: number;
  title: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface VoteToggleResponse {
  issueId: number;
  upvoteCount: number;
  hasUpvoted: boolean;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface IssueFilterParams {
  search?: string;
  wardId?: number | null;
  categoryId?: number | null;
  status?: string;
  priority?: string;
  overdueOnly?: boolean;
  sortBy?: string;
  page?: number;
  pageSize?: number;
}

export const API_BASE_URL = 'http://localhost:5000';

export function resolveAssetUrl(path?: string | null): string | null {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}
