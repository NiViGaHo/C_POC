import z from "zod";

export const ScanSchema = z.object({
  id: z.number(),
  user_id: z.string(),
  image_url: z.string(),
  extracted_text: z.string().nullable(),
  confidence_score: z.number().nullable(),
  document_type: z.string().nullable(),
  is_processing: z.boolean(),
  detected_date: z.string().nullable(),
  detected_date_format: z.string().nullable(),
  is_verified: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type Scan = z.infer<typeof ScanSchema>;

export const ReferenceDateFormatSchema = z.object({
  id: z.number(),
  user_id: z.string(),
  date_value: z.string(),
  date_format: z.string(),
  is_active: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type ReferenceDateFormat = z.infer<typeof ReferenceDateFormatSchema>;

export const UploadResponseSchema = z.object({
  scan_id: z.number(),
  message: z.string(),
});

export type UploadResponse = z.infer<typeof UploadResponseSchema>;

export const OcrResultSchema = z.object({
  text: z.string(),
  confidence: z.number(),
  document_type: z.string().optional(),
});

export type OcrResult = z.infer<typeof OcrResultSchema>;

export const DateExtractionSchema = z.object({
  date: z.string(),
  format: z.string(),
  confidence: z.number(),
});

export type DateExtraction = z.infer<typeof DateExtractionSchema>;

export const DateCandidateSchema = z.object({
  iso: z.string(),
  display: z.string(),
  score: z.number(),
  snippet: z.string(),
  format: z.string(),
});

export type DateCandidate = z.infer<typeof DateCandidateSchema>;

export const DateExtractionResultSchema = z.object({
  candidates: z.array(DateCandidateSchema),
  bestMatch: DateCandidateSchema.nullable(),
});

export type DateExtractionResult = z.infer<typeof DateExtractionResultSchema>;

export const VerificationRequestSchema = z.object({
  scan_id: z.number(),
  verified_date: z.string(),
  verified_format: z.string(),
});

export type VerificationRequest = z.infer<typeof VerificationRequestSchema>;

export const TeamSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string().nullable(),
  created_by: z.string(),
  role: z.string().optional(),
  joined_at: z.string().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type Team = z.infer<typeof TeamSchema>;

export const FormatChangeSchema = z.object({
  id: z.number(),
  team_id: z.number(),
  initiated_by: z.string(),
  old_format_date: z.string().nullable(),
  old_format_format: z.string().nullable(),
  new_format_date: z.string(),
  new_format_format: z.string(),
  status: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type FormatChange = z.infer<typeof FormatChangeSchema>;

export const FormatChangeTaskSchema = z.object({
  id: z.number(),
  format_change_id: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  assigned_to: z.string().nullable(),
  status: z.string(),
  is_required: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type FormatChangeTask = z.infer<typeof FormatChangeTaskSchema>;

export const NotificationSchema = z.object({
  id: z.number(),
  user_id: z.string(),
  team_id: z.number().nullable(),
  type: z.string(),
  title: z.string(),
  message: z.string(),
  data: z.string().nullable(),
  is_read: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type Notification = z.infer<typeof NotificationSchema>;
