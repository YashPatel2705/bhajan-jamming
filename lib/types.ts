export interface RawResponse {
  address?: string
  total_family_count?: string | number
  family_member_names?: string
  heard_about?: string
  referred_by?: string
  [key: string]: unknown
}

export interface ResponseMeta {
  response_id: string
  status: 'new' | 'contacted' | 'confirmed' | 'declined'
  notes: string | null
  tags: string[]
  updated_at: string
}

export interface RegistrationRow {
  id: string
  response_id: string
  submitted_at: string
  ingested_at: string
  name: string
  email: string
  phone: string
  raw: RawResponse
  response_meta: ResponseMeta[] | null
}

export interface DayBucket {
  label: string
  count: number
}

export interface Stats {
  total: number
  attendees: number
  last24h: number
  byDay: DayBucket[]
}
