/**
 * Google Apps Script: Thai TTS Web App Wrapper
 * 
 * This Google Apps Script serves as an optional CORS proxy for the Vercel API.
 * It's not strictly required (Vercel handles CORS), but can be useful for:
 * - Additional logging and monitoring
 * - CORS bridging in restricted environments
 * - Rate limiting and caching
 * 
 * SETUP INSTRUCTIONS:
 * 1. Go to https://script.google.com
 * 2. Create a new project
 * 3. Paste this entire file into the editor
 * 4. Replace YOUR_VERCEL_URL with your actual Vercel deployment URL
 * 5. Save the project
 * 6. Click "Deploy" > "New Deployment" > "Type: Web app"
 * 7. Set "Execute as" to your Google account
 * 8. Set "Who has access" to "Anyone"
 * 9. Copy the deployment URL and use it as your frontend API endpoint
 * 10. Keep the Vercel API URL secret in this script (server-side)
 */

// Configuration - Replace with your actual Vercel deployment URL
const VERCEL_API_URL = 'https://YOUR_VERCEL_URL/api/generate';

/**
 * Main handler for GET requests
 * @param {Object} e - Event object from doGet
 */
function doGet(e) {
  try {
    return handleRequest(e);
  } catch (error) {
    return createJsonResponse({ error: error.toString() }, 500);
  }
}

/**
 * Main handler for POST requests
 * @param {Object} e - Event object from doPost
 */
function doPost(e) {
  try {
    return handleRequest(e);
  } catch (error) {
    return createJsonResponse({ error: error.toString() }, 500);
  }
}

/**
 * Process TTS request and proxy to Vercel API
 * @param {Object} e - Event object
 */
function handleRequest(e) {
  // Validate URL configuration - CRITICAL CHECK
  if (!VERCEL_API_URL || VERCEL_API_URL.includes('YOUR_VERCEL_URL') || VERCEL_API_URL.trim() === '') {
    return createJsonResponse({ 
      error: 'Configuration error: Replace YOUR_VERCEL_URL in Code.gs with your Vercel deployment URL. ' +
             'See setup instructions. Example: https://thai-tts-webapp-abc123.vercel.app/api/generate' 
    }, 500);
  }

  // Extract parameters from request
  const params = e.parameter || {};
  
  const text = params.text || '';
  const voiceDescription = params.voice_description || 'A female speaker with a slightly low-pitched voice';
  const cfgValue = params.cfg_value || '3.0';

  // Validation
  if (!text || text.trim().length === 0) {
    return createJsonResponse({ error: 'Text parameter is required' }, 400);
  }

  if (text.length > 500) {
    return createJsonResponse({ error: 'Text must be 500 characters or less' }, 400);
  }

  // Log the request (optional)
  Logger.log('TTS Request: text="' + text.substring(0, 50) + '..." voice="' + voiceDescription + '" cfg=' + cfgValue);

  try {
    // Build URL with query parameters
    const queryString = 'text=' + encodeURIComponent(text) + 
                       '&voice_description=' + encodeURIComponent(voiceDescription) + 
                       '&cfg_value=' + encodeURIComponent(cfgValue);
    
    const url = VERCEL_API_URL + '?' + queryString;

    // Call Vercel API
    const options = {
      method: 'get',
      headers: {
        'Accept': 'application/json'
      },
      muteHttpExceptions: true,
      timeout: 60
    };

    const response = UrlFetchApp.fetch(url, options);
    const responseCode = response.getResponseCode();
    const responseText = response.getContentText();

    if (responseCode !== 200) {
      Logger.log('Vercel API error: ' + responseCode + ' ' + responseText);
      return createJsonResponse({ 
        error: 'TTS service error: ' + responseCode 
      }, responseCode);
    }

    // Parse and return response
    const result = JSON.parse(responseText);
    return createJsonResponse(result, 200);

  } catch (error) {
    Logger.log('Request error: ' + error.toString());
    return createJsonResponse({ 
      error: 'Failed to process request: ' + error.toString() 
    }, 500);
  }
}

/**
 * Create JSON response with proper headers
 * @param {Object} data - Data to return
 * @param {number} code - HTTP status code
 */
function createJsonResponse(data, code) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON)
    .setHeader('Access-Control-Allow-Origin', '*')
    .setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    .setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept')
    .setHeader('Cache-Control', 'no-cache');
}

/**
 * Handle CORS preflight requests
 */
function doOptions(e) {
  return createJsonResponse({}, 200);
}

/**
 * Test function (run this to verify setup)
 * Check Apps Script execution log for results
 */
function testTTS() {
  const testEvent = {
    parameter: {
      text: 'สวัสดีค่ะ',
      voice_description: 'female voice, calm',
      cfg_value: '3.0'
    }
  };

  const result = handleRequest(testEvent);
  Logger.log('Test result: ' + result.getContentText());
}
