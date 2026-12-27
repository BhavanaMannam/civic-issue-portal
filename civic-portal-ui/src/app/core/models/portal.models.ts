export interface AuthResponse {
  token: string;
  userId: number;
  fullName: string;
  email: string;
  role: 'Citizen' | 'FieldOfficer' | 'Admin';
  wardId?: number;
}

export interface Ward {
  id: number;
  wardNumber: string;
  name: string;
  zoneName: string;
}

export interface IssueCategory {
  id: number;
  name: string;
  departmentName: string;
  slaHours: number;
  iconClass: string;
}

export interface CivicIssueSummary {
  id: number;
  ticketCode: string;
  title: string;
  description: string;
  addressLandmark: string;
  latitude?: number;
  longitude?: number;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: string;
  upvoteCount: number;
  evidencePhotoUrl?: string;
  resolutionPhotoUrl?: string;
  slaDueAt: string;
  createdAt: string;
  resolvedAt?: string;
  isOverdue: boolean;
  ward: { id: number; wardNumber: string; name: string };
  category: { id: number; name: string; departmentName: string; slaHours: number };
  reporterName: string;
  assignedOfficerName?: string;
}

export interface CivicIssueDetail extends CivicIssueSummary {
  userHasVoted: boolean;
  canReopen: boolean;
  parentIssueId?: number;
  reporter: { id: number; fullName: string };
  assignedOfficer?: { id: number; fullName: string; department: string };
  timeline: {
    id: number;
    oldStatus?: string;
    newStatus: string;
    notes: string;
    changedAt: string;
    changedBy: string;
    changedByRole: string;
  }[];
  comments: {
    id: number;
    commentText: string;
    isOfficialNote: boolean;
    createdAt: string;
    authorName: string;
    authorRole: string;
  }[];
  feedback?: {
    rating: number;
    feedbackText?: string;
    createdAt: string;
  };
}
