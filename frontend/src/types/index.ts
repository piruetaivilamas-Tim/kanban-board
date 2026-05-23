// src/types/index.ts
export interface User {
  id: string;
  email: string;
  name: string;
  created_at?: string;
}

export interface Tag {
  id: string;
  board_id: string;
  name: string;
  color: string;
}

export interface Task {
  id: string;
  column_id: string;
  title: string;
  description: string | null;
  position: number;
  created_at: string;
  updated_at: string;
  assignees: User[];
  tags: Tag[];
}

export interface Column {
  id: string;
  board_id: string;
  name: string;
  position: number;
  updated_at: string;
  tasks: Task[];
}

export interface BoardMember {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'member';
  invited_at: string;
}

export interface Board {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
  columns_count: number;
  tasks_count: number;
  members_count: number;
  columns: Column[];
  members: BoardMember[];
  tags: Tag[];
}

export interface Notification {
  id: string;
  user_id: string;
  message: string;
  is_read: boolean;
  created_at: string;
  related_task_id?: string | null;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
}
