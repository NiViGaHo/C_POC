import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  exchangeCodeForSessionToken,
  getOAuthRedirectUrl,
  authMiddleware,
  deleteSession,
  MOCHA_SESSION_TOKEN_COOKIE_NAME,
} from "@getmocha/users-service/backend";
import { getCookie, setCookie } from "hono/cookie";


const app = new Hono<{ Bindings: Env }>();

app.use("/*", cors());

// Authentication routes
app.get('/api/oauth/google/redirect_url', async (c) => {
  const redirectUrl = await getOAuthRedirectUrl('google', {
    apiUrl: c.env.MOCHA_USERS_SERVICE_API_URL,
    apiKey: c.env.MOCHA_USERS_SERVICE_API_KEY,
  });

  return c.json({ redirectUrl }, 200);
});

app.post("/api/sessions", async (c) => {
  const body = await c.req.json();

  if (!body.code) {
    return c.json({ error: "No authorization code provided" }, 400);
  }

  const sessionToken = await exchangeCodeForSessionToken(body.code, {
    apiUrl: c.env.MOCHA_USERS_SERVICE_API_URL,
    apiKey: c.env.MOCHA_USERS_SERVICE_API_KEY,
  });

  setCookie(c, MOCHA_SESSION_TOKEN_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    path: "/",
    sameSite: "none",
    secure: true,
    maxAge: 60 * 24 * 60 * 60, // 60 days
  });

  return c.json({ success: true }, 200);
});

app.get("/api/users/me", authMiddleware, async (c) => {
  return c.json(c.get("user"));
});

app.get('/api/logout', async (c) => {
  const sessionToken = getCookie(c, MOCHA_SESSION_TOKEN_COOKIE_NAME);

  if (typeof sessionToken === 'string') {
    await deleteSession(sessionToken, {
      apiUrl: c.env.MOCHA_USERS_SERVICE_API_URL,
      apiKey: c.env.MOCHA_USERS_SERVICE_API_KEY,
    });
  }

  setCookie(c, MOCHA_SESSION_TOKEN_COOKIE_NAME, '', {
    httpOnly: true,
    path: '/',
    sameSite: 'none',
    secure: true,
    maxAge: 0,
  });

  return c.json({ success: true }, 200);
});

// Enhanced confidence calculation for date detection
function calculateDateConfidence(extractedText: string): { confidence: number; documentType: string } {
  const datePatterns = [
    /\b\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}\b/g,
    /\b\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2}\b/g,
    /\b\d{8}\b/g,
    /\b\d{6}\b/g
  ];
  
  const hasDatePattern = datePatterns.some(pattern => pattern.test(extractedText));
  const baseConfidence = extractedText.length > 0 ? 0.8 : 0;
  const dateBonus = hasDatePattern ? 0.2 : 0;
  
  return {
    confidence: Math.min(baseConfidence + dateBonus, 1.0),
    documentType: hasDatePattern ? 'can_bottom_with_date' : 'can_bottom'
  };
}

// Create scan with OCR results (OCR now processed on frontend)
app.post("/api/scans", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    const body = await c.req.json();
    const { extractedText, confidence, scanType, detectedDate, detectedDateFormat } = body;
    
    // For demo purposes, we'll use a placeholder image URL
    // In production, you'd upload to Cloudflare R2 or similar
    const imageUrl = `https://via.placeholder.com/400x300?text=Uploaded+Image`;
    
    // Calculate enhanced confidence and document type
    const { confidence: finalConfidence, documentType } = calculateDateConfidence(extractedText || '');
    const combinedConfidence = confidence ? (confidence + finalConfidence) / 2 : finalConfidence;
    
    // Determine final document type based on scan type and date detection
    let finalDocumentType = documentType;
    if (scanType === 'document' && detectedDate) {
      finalDocumentType = 'document_with_date';
    } else if (scanType === 'can') {
      finalDocumentType = documentType;
    }
    
    // Create scan record with OCR results and date information
    const { success, meta } = await c.env.DB.prepare(`
      INSERT INTO scans (user_id, image_url, extracted_text, confidence_score, document_type, detected_date, detected_date_format, is_verified, is_processing, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, datetime('now'), datetime('now'))
    `).bind(
      user.id, 
      imageUrl, 
      extractedText || '', 
      combinedConfidence, 
      finalDocumentType,
      detectedDate,
      detectedDateFormat
    ).run();

    if (!success) {
      return c.json({ error: "Failed to create scan record" }, 500);
    }

    const scanId = meta.last_row_id;

    return c.json({ 
      scan_id: scanId, 
      message: "Scan completed successfully" 
    }, 201);
    
  } catch (error) {
    return c.json({ error: "Scan creation failed" }, 500);
  }
});

// Get user's scans
app.get("/api/scans", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const { results } = await c.env.DB.prepare(`
    SELECT * FROM scans 
    WHERE user_id = ? 
    ORDER BY created_at DESC
  `).bind(user.id).all();

  return c.json(results);
});

// Get specific scan
app.get("/api/scans/:id", authMiddleware, async (c) => {
  const user = c.get("user");
  const scanId = c.req.param("id");
  
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const scan = await c.env.DB.prepare(`
    SELECT * FROM scans 
    WHERE id = ? AND user_id = ?
  `).bind(scanId, user.id).first();

  if (!scan) {
    return c.json({ error: "Scan not found" }, 404);
  }

  return c.json(scan);
});

// Update scan verification
app.put("/api/scans/:id/verify", authMiddleware, async (c) => {
  const user = c.get("user");
  const scanId = c.req.param("id");
  
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    const body = await c.req.json();
    const { verified_date, verified_format } = body;

    // Update the scan with verified information
    const { success } = await c.env.DB.prepare(`
      UPDATE scans 
      SET detected_date = ?, detected_date_format = ?, is_verified = 1, updated_at = datetime('now')
      WHERE id = ? AND user_id = ?
    `).bind(verified_date, verified_format, scanId, user.id).run();

    if (!success) {
      return c.json({ error: "Failed to update scan" }, 500);
    }

    // Fetch and return updated scan
    const updatedScan = await c.env.DB.prepare(`
      SELECT * FROM scans 
      WHERE id = ? AND user_id = ?
    `).bind(scanId, user.id).first();

    return c.json(updatedScan);
  } catch (error) {
    return c.json({ error: "Failed to verify scan" }, 500);
  }
});

// Create reference date format
app.post("/api/reference-date-formats", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    const body = await c.req.json();
    const { date_value, date_format } = body;

    // Deactivate any existing active reference formats for this user
    await c.env.DB.prepare(`
      UPDATE reference_date_formats 
      SET is_active = 0, updated_at = datetime('now')
      WHERE user_id = ? AND is_active = 1
    `).bind(user.id).run();

    // Insert new reference format
    const { success, meta } = await c.env.DB.prepare(`
      INSERT INTO reference_date_formats (user_id, date_value, date_format, is_active, created_at, updated_at)
      VALUES (?, ?, ?, 1, datetime('now'), datetime('now'))
    `).bind(user.id, date_value, date_format).run();

    if (!success) {
      return c.json({ error: "Failed to create reference date format" }, 500);
    }

    return c.json({ 
      id: meta.last_row_id,
      message: "Reference date format saved successfully" 
    }, 201);
  } catch (error) {
    return c.json({ error: "Failed to save reference date format" }, 500);
  }
});

// Get user's active reference date format
app.get("/api/reference-date-formats/active", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const activeFormat = await c.env.DB.prepare(`
    SELECT * FROM reference_date_formats 
    WHERE user_id = ? AND is_active = 1
    ORDER BY created_at DESC
    LIMIT 1
  `).bind(user.id).first();

  if (!activeFormat) {
    return c.json({ error: "No active reference date format found" }, 404);
  }

  return c.json(activeFormat);
});

// Team management routes
app.post("/api/teams", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    const body = await c.req.json();
    const { name, description } = body;

    const { success, meta } = await c.env.DB.prepare(`
      INSERT INTO teams (name, description, created_by, created_at, updated_at)
      VALUES (?, ?, ?, datetime('now'), datetime('now'))
    `).bind(name, description, user.id).run();

    if (!success) {
      return c.json({ error: "Failed to create team" }, 500);
    }

    // Add creator as team member
    await c.env.DB.prepare(`
      INSERT INTO team_members (team_id, user_id, role, created_at, updated_at)
      VALUES (?, ?, 'admin', datetime('now'), datetime('now'))
    `).bind(meta.last_row_id, user.id).run();

    return c.json({ id: meta.last_row_id, message: "Team created successfully" }, 201);
  } catch (error) {
    return c.json({ error: "Failed to create team" }, 500);
  }
});

app.get("/api/teams", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const { results } = await c.env.DB.prepare(`
    SELECT t.*, tm.role, tm.joined_at
    FROM teams t
    JOIN team_members tm ON t.id = tm.team_id
    WHERE tm.user_id = ?
    ORDER BY t.created_at DESC
  `).bind(user.id).all();

  return c.json(results);
});

app.post("/api/teams/:id/join", authMiddleware, async (c) => {
  const user = c.get("user");
  const teamId = c.req.param("id");
  
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    // Check if user is already a member
    const existingMember = await c.env.DB.prepare(`
      SELECT id FROM team_members WHERE team_id = ? AND user_id = ?
    `).bind(teamId, user.id).first();

    if (existingMember) {
      return c.json({ error: "Already a team member" }, 400);
    }

    const { success } = await c.env.DB.prepare(`
      INSERT INTO team_members (team_id, user_id, role, created_at, updated_at)
      VALUES (?, ?, 'operator', datetime('now'), datetime('now'))
    `).bind(teamId, user.id).run();

    if (!success) {
      return c.json({ error: "Failed to join team" }, 500);
    }

    return c.json({ message: "Successfully joined team" }, 200);
  } catch (error) {
    return c.json({ error: "Failed to join team" }, 500);
  }
});

// Format change management
app.post("/api/format-changes", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    const body = await c.req.json();
    const { team_id, new_format_date, new_format_format, old_format_date, old_format_format } = body;

    // Verify user is team member
    const teamMember = await c.env.DB.prepare(`
      SELECT id FROM team_members WHERE team_id = ? AND user_id = ?
    `).bind(team_id, user.id).first();

    if (!teamMember) {
      return c.json({ error: "Not a team member" }, 403);
    }

    const { success, meta } = await c.env.DB.prepare(`
      INSERT INTO format_changes (team_id, initiated_by, old_format_date, old_format_format, new_format_date, new_format_format, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'pending', datetime('now'), datetime('now'))
    `).bind(team_id, user.id, old_format_date, old_format_format, new_format_date, new_format_format).run();

    if (!success) {
      return c.json({ error: "Failed to create format change" }, 500);
    }

    const formatChangeId = meta.last_row_id;

    // Create default tasks
    const defaultTasks = [
      { title: "Machine Calibration", description: "Calibrate machine settings for new format", is_required: true },
      { title: "Quality Check Setup", description: "Prepare quality control parameters", is_required: true },
      { title: "Line Inspection", description: "Inspect production line for format compatibility", is_required: true },
      { title: "Safety Review", description: "Review safety protocols for new format", is_required: true },
      { title: "Documentation Update", description: "Update production documentation", is_required: false }
    ];

    for (const task of defaultTasks) {
      await c.env.DB.prepare(`
        INSERT INTO format_change_tasks (format_change_id, title, description, status, is_required, created_at, updated_at)
        VALUES (?, ?, ?, 'not_started', ?, datetime('now'), datetime('now'))
      `).bind(formatChangeId, task.title, task.description, task.is_required).run();
    }

    // Notify all team members
    const teamMembers = await c.env.DB.prepare(`
      SELECT user_id FROM team_members WHERE team_id = ? AND user_id != ?
    `).bind(team_id, user.id).all();

    for (const member of teamMembers.results) {
      await c.env.DB.prepare(`
        INSERT INTO notifications (user_id, team_id, type, title, message, data, created_at, updated_at)
        VALUES (?, ?, 'format_change', 'Format Change Initiated', 'A new format change has been initiated for your team', ?, datetime('now'), datetime('now'))
      `).bind(member.user_id, team_id, JSON.stringify({ format_change_id: formatChangeId })).run();
    }

    return c.json({ id: formatChangeId, message: "Format change initiated successfully" }, 201);
  } catch (error) {
    return c.json({ error: "Failed to create format change" }, 500);
  }
});

app.get("/api/teams/:id/format-changes", authMiddleware, async (c) => {
  const user = c.get("user");
  const teamId = c.req.param("id");
  
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  // Verify user is team member
  const teamMember = await c.env.DB.prepare(`
    SELECT id FROM team_members WHERE team_id = ? AND user_id = ?
  `).bind(teamId, user.id).first();

  if (!teamMember) {
    return c.json({ error: "Not a team member" }, 403);
  }

  const { results } = await c.env.DB.prepare(`
    SELECT * FROM format_changes 
    WHERE team_id = ? 
    ORDER BY created_at DESC
  `).bind(teamId).all();

  return c.json(results);
});

app.get("/api/format-changes/:id/tasks", authMiddleware, async (c) => {
  const user = c.get("user");
  const formatChangeId = c.req.param("id");
  
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const { results } = await c.env.DB.prepare(`
    SELECT * FROM format_change_tasks 
    WHERE format_change_id = ? 
    ORDER BY created_at ASC
  `).bind(formatChangeId).all();

  return c.json(results);
});

app.put("/api/format-change-tasks/:id", authMiddleware, async (c) => {
  const user = c.get("user");
  const taskId = c.req.param("id");
  
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    const body = await c.req.json();
    const { status, assigned_to } = body;

    const { success } = await c.env.DB.prepare(`
      UPDATE format_change_tasks 
      SET status = ?, assigned_to = ?, updated_at = datetime('now')
      WHERE id = ?
    `).bind(status, assigned_to, taskId).run();

    if (!success) {
      return c.json({ error: "Failed to update task" }, 500);
    }

    // If status is problematic, notify team members
    if (status === 'problematic') {
      const task = await c.env.DB.prepare(`
        SELECT fct.*, fc.team_id 
        FROM format_change_tasks fct
        JOIN format_changes fc ON fct.format_change_id = fc.id
        WHERE fct.id = ?
      `).bind(taskId).first();

      if (task) {
        const teamMembers = await c.env.DB.prepare(`
          SELECT user_id FROM team_members WHERE team_id = ? AND user_id != ?
        `).bind(task.team_id, user.id).all();

        for (const member of teamMembers.results) {
          await c.env.DB.prepare(`
            INSERT INTO notifications (user_id, team_id, type, title, message, data, created_at, updated_at)
            VALUES (?, ?, 'task_problem', 'Task Problem Reported', ?, ?, datetime('now'), datetime('now'))
          `).bind(
            member.user_id, 
            task.team_id, 
            `Problem reported with task: ${task.title}`,
            JSON.stringify({ task_id: taskId, format_change_id: task.format_change_id })
          ).run();
        }
      }
    }

    return c.json({ message: "Task updated successfully" }, 200);
  } catch (error) {
    return c.json({ error: "Failed to update task" }, 500);
  }
});

// Notifications
app.get("/api/notifications", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const { results } = await c.env.DB.prepare(`
    SELECT * FROM notifications 
    WHERE user_id = ? 
    ORDER BY created_at DESC
    LIMIT 50
  `).bind(user.id).all();

  return c.json(results);
});

app.put("/api/notifications/:id/read", authMiddleware, async (c) => {
  const user = c.get("user");
  const notificationId = c.req.param("id");
  
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const { success } = await c.env.DB.prepare(`
    UPDATE notifications 
    SET is_read = 1, updated_at = datetime('now')
    WHERE id = ? AND user_id = ?
  `).bind(notificationId, user.id).run();

  if (!success) {
    return c.json({ error: "Failed to mark notification as read" }, 500);
  }

  return c.json({ message: "Notification marked as read" }, 200);
});

export default app;
