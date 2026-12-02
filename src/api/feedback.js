import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase, adminDb } from '@/lib/supabase'
import { toast } from 'sonner'

const KEYS = {
  all: ['admin', 'feedback'],
}

async function fetchFeedback() {
  const { data: feedback, error } = await supabase
    .from('user_feedback')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw error
  if (!feedback?.length) return []

  const userIds = [...new Set(feedback.map((f) => f.workspace_user_id))]

  // Agency name, email and logo come from admin_get_clients (Tercero #237),
  // which reads the agency profile and plan for every workspace. A direct
  // table read would see only the Superadmin's own workspace under RLS.
  const { data: agencies, error: agenciesError } = await adminDb.rpc('admin_get_clients')
  if (agenciesError) throw agenciesError

  const wanted = new Set(userIds)
  const subMap = Object.fromEntries(
    (agencies || []).filter((a) => wanted.has(a.user_id)).map((a) => [a.user_id, a])
  )

  return feedback.map((f) => ({
    ...f,
    email:       subMap[f.workspace_user_id]?.email       ?? null,
    agency_name: subMap[f.workspace_user_id]?.agency_name ?? null,
    logo_url:    subMap[f.workspace_user_id]?.logo_url    ?? null,
  }))
}

async function updateFeedbackStatus({ id, status, admin_notes }) {
  const { error } = await supabase
    .from('user_feedback')
    .update({ status, admin_notes, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

export function useFeedback() {
  return useQuery({
    queryKey: KEYS.all,
    queryFn: fetchFeedback,
  })
}

export function useUpdateFeedbackStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: updateFeedbackStatus,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.all })
      toast.success('Status updated')
    },
    onError: (e) => toast.error(e.message || 'Failed to update'),
  })
}

export const FEEDBACK_STATUSES = ['received', 'open', 'in_progress', 'resolved', 'closed']
