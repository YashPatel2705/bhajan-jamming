/**
 * Google Apps Script — attach to your Google Form's spreadsheet.
 *
 * Setup:
 *  1. Open the linked Google Sheet → Extensions → Apps Script
 *  2. Paste this file
 *  3. Fill in EDGE_URL and INGEST_SECRET below (or store in Script Properties)
 *  4. Add a trigger: Edit → Triggers → Add trigger
 *     Function: onFormSubmit | Event source: From spreadsheet | Event type: On form submit
 *  5. Authorize the script when prompted
 *
 * The source sheet is NEVER modified — this only reads the response and POSTs it.
 */

// ── Config ────────────────────────────────────────────────────────────────────
// Prefer Script Properties over hard-coding secrets:
//   Project Settings → Script Properties → Add property
var EDGE_URL = PropertiesService.getScriptProperties().getProperty('EDGE_URL')
  || 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/ingest-response';

var INGEST_SECRET = PropertiesService.getScriptProperties().getProperty('INGEST_SECRET')
  || 'YOUR_INGEST_SECRET';

// ── Field name mapping ────────────────────────────────────────────────────────
// Map your exact Google Form question titles to the payload keys.
// Find question titles by logging them: Logger.log(item.getItem().getTitle())
var FIELD_MAP = {
  'Full Name':                              'name',
  'Email Address':                          'email',
  'Contact Number':                         'phone',
  'Address':                                'address',
  'Total Family Count':                     'total_family_count',
  'Family Member Names':                    'family_member_names',
  'How did you hear about this event?':     'heard_about',
  'Referred by':                            'referred_by',
};

// ── Trigger function ──────────────────────────────────────────────────────────
function onFormSubmit(e) {
  var response = e.response;
  var items = response.getItemResponses();

  // Build payload from field map
  var payload = {
    response_id:   response.getId(),
    submitted_at:  response.getTimestamp().toISOString(),
  };

  items.forEach(function(item) {
    var title = item.getItem().getTitle();
    var key   = FIELD_MAP[title];
    if (key) payload[key] = item.getResponse() || '';
  });

  // Ensure required fields have defaults
  payload.name  = payload.name  || '(unknown)';
  payload.email = payload.email || '';
  payload.phone = payload.phone || '';

  // POST to Edge Function
  var options = {
    method:           'post',
    contentType:      'application/json',
    headers:          { 'x-ingest-secret': INGEST_SECRET },
    payload:          JSON.stringify(payload),
    muteHttpExceptions: true,
  };

  var resp = UrlFetchApp.fetch(EDGE_URL, options);
  var code = resp.getResponseCode();

  if (code !== 200) {
    // Log failures to a "Ingest Errors" sheet for debugging
    logError_(response.getId(), code, resp.getContentText());
  }
}

// ── Error logging ─────────────────────────────────────────────────────────────
function logError_(responseId, statusCode, body) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Ingest Errors');
  if (!sheet) {
    sheet = ss.insertSheet('Ingest Errors');
    sheet.appendRow(['Timestamp', 'Response ID', 'Status', 'Body']);
  }
  sheet.appendRow([new Date(), responseId, statusCode, body.slice(0, 500)]);
}

// ── One-off test ──────────────────────────────────────────────────────────────
// Run this manually to verify the Edge Function is reachable before setting
// up the real trigger.
function testPing() {
  var payload = {
    response_id:   'test_' + Date.now(),
    submitted_at:  new Date().toISOString(),
    name:          'Test User',
    email:         'test@example.com',
    phone:         '+1 (000) 000-0000',
    address:       '123 Test St, Cambridge, ON',
    total_family_count: '2',
    family_member_names: '1. Test Member',
    heard_about:   'Social Media',
    referred_by:   '',
  };

  var options = {
    method:           'post',
    contentType:      'application/json',
    headers:          { 'x-ingest-secret': INGEST_SECRET },
    payload:          JSON.stringify(payload),
    muteHttpExceptions: true,
  };

  var resp = UrlFetchApp.fetch(EDGE_URL, options);
  Logger.log('Status: ' + resp.getResponseCode());
  Logger.log('Body: '   + resp.getContentText());
}
