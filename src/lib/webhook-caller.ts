
"use client";

const WEBHOOK_URL = 'https://27e46384a0ae.ngrok-free.app/webhook-test/EduVisor';

/**
 * A centralized function to call the external webhook.
 * @param flowName The name of the AI flow to invoke.
 * @param payload The data to send to the flow.
 * @returns The JSON response from the webhook.
 */
export async function callWebhook(flowName: string, payload: any): Promise<any> {
  try {
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': 'true',
      },
      body: JSON.stringify({
        flow: flowName,
        data: payload,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Network response was not ok. Status: ${response.status}. Body: ${errorText}`);
    }

    const jsonResponse = await response.json();
    
    // The AI response is nested. Extract and parse the stringified JSON.
    if (jsonResponse && Array.isArray(jsonResponse) && jsonResponse.length > 0 && jsonResponse[0].content?.parts?.[0]?.text) {
        const textContent = jsonResponse[0].content.parts[0].text;
        try {
            // The actual data is a JSON string within the 'text' field.
            return JSON.parse(textContent);
        } catch (e) {
            console.error("Failed to parse nested JSON from webhook response:", e);
            throw new Error("Webhook returned unparsable content.");
        }
    }

    // Fallback for cases where the response might not be nested as expected.
    return jsonResponse;

  } catch (error) {
    console.error(`Error calling webhook for flow '${flowName}':`, error);
    throw error;
  }
}
