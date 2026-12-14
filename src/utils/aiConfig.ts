export interface AISettings {
  base44Enabled: boolean;
  geminiEnabled: boolean;
}

const STORAGE_KEY = 'labs_ai_settings_v1';

export const getAISettings = (): AISettings => {
  if (typeof window === 'undefined') {
    return { base44Enabled: true, geminiEnabled: true };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        base44Enabled: parsed.base44Enabled ?? true,
        geminiEnabled: parsed.geminiEnabled ?? true,
      };
    }
  } catch (e) {
    console.error('Error reading AI settings:', e);
  }
  return { base44Enabled: true, geminiEnabled: true };
};

export const saveAISettings = (settings: AISettings) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    window.dispatchEvent(new Event('labs_ai_settings_updated'));
  } catch (e) {
    console.error('Error saving AI settings:', e);
  }
};

export const callBase44Agent = async (prompt: string): Promise<string> => {
  const settings = getAISettings();
  if (!settings.base44Enabled) {
    throw new Error('Base44 agent is currently disabled in AI settings.');
  }

  const url = 'https://app.base44.com/api/agents/69cf132459760fb230443fba/conversations/69cf13276e1663b653c2cdce/messages';
  const token = 'b44u_8bfdbec0989d41880bd051f76a9842e15f5702aaa705f7d54d8e4b43a744bfa2';

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ role: 'user', content: prompt }),
  });

  if (!res.ok) {
    throw new Error(`Base44 agent API error: ${res.status} ${res.statusText}`);
  }

  const data = await res.json();
  return data.content || data.response || JSON.stringify(data);
};
