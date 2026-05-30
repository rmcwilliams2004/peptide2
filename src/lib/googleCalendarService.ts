/**
 * Service to interface with Google Calendar API using authenticated Google credentials.
 */

export interface CalendarEventPayload {
  token: string;
  title: string;
  description: string;
  startTime: string; // ISO-8601 UTC timestamp
  endTime: string;   // ISO-8601 UTC timestamp
  attendees?: string[];
}

export interface CalendarEventResult {
  htmlLink?: string;
  hangoutLink?: string;
}

/**
 * Dispatches an event creation call with explicit Google Meet conference resource allocation
 */
export async function createAuraCalendarEvent(payload: CalendarEventPayload): Promise<CalendarEventResult | null> {
  const { token, title, description, startTime, endTime, attendees = [] } = payload;
  
  // Query parameter conferenceDataVersion=1 is essential to instruct calendar to handle Meet creation
  const url = 'https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1';
  
  const attendeeList = attendees.map(email => ({ email: email.trim() }));
  
  const body = {
    summary: title,
    description: description,
    start: {
      dateTime: startTime,
      timeZone: 'UTC'
    },
    end: {
      dateTime: endTime,
      timeZone: 'UTC'
    },
    attendees: attendeeList,
    conferenceData: {
      createRequest: {
        requestId: `aura-session-${Math.random().toString(36).substring(2, 10)}`,
        conferenceSolutionKey: {
          type: 'hangoutsMeet'
        }
      }
    }
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errText = await response.text();
    console.warn('[Calendar SDK] Error posting event:', errText);
    throw new Error(`Google Calendar API error: ${response.status} ${response.statusText} - ${errText}`);
  }

  const data = await response.json();
  
  // Resolve Google Meet link from hangLink or conference entry points
  const hangoutLink = data.hangoutLink || data.conferenceData?.entryPoints?.find((ep: any) => ep.entryPointType === 'video')?.uri;

  return {
    htmlLink: data.htmlLink,
    hangoutLink: hangoutLink
  };
}
