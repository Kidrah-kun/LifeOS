import AsyncStorage from '@react-native-async-storage/async-storage';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const STORAGE_KEY = 'groq_api_key';

export const GROQ_MODEL = 'openai/gpt-oss-20b';
export const GROQ_VISION_MODEL = 'llama-3.2-11b-vision';

export async function setGroqApiKey(key: string | null) {
  if (!key) {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } else {
    await AsyncStorage.setItem(STORAGE_KEY, key);
  }
}

export async function getGroqApiKey() {
  const key = await AsyncStorage.getItem(STORAGE_KEY);
  return key || null;
}

export async function callGroq(prompt: string, systemMessage = "You are 'LifeOS Intelligence'. Give punchy, 2-sentence max productivity advice based on the user's data.") {
  return callGroqChat([{ role: 'system', content: systemMessage }, { role: 'user', content: prompt }]);
}

export async function callGroqChat(messages: any[], model = GROQ_MODEL) {
  const apiKey = await getGroqApiKey();
  if (!apiKey) return "Error: Your Groq key isn't working. Check it in Settings.";

  try {
    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: model,
        messages: messages,
        temperature: 0.7,
        max_tokens: 512,
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      console.error('Groq API Error:', data);
      const status = response.status;
      if (status === 401 || status === 403) return "Error: Your Groq key isn't working. Check it in Settings.";
      if (status === 404 || data.error?.code === 'model_not_found') return "Error: This AI model is no longer available. We're updating it — try again shortly.";
      if (status === 429) return "Error: Too many requests right now. Try again in a moment.";
      return `Error: Couldn't reach the AI right now. Check your connection.`;
    }

    return data.choices?.[0]?.message?.content || "Error: Unexpected response format.";
  } catch (error) {
    console.error('Groq fetch error:', error);
    return "Error: Couldn't reach the AI right now. Check your connection.";
  }
}

export async function callGroqVision(prompt: string, imageBase64: string) {
  const apiKey = await getGroqApiKey();
  if (!apiKey) return "Error: Your Groq key isn't working. Check it in Settings.";
  
  try {
    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: GROQ_VISION_MODEL,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              {
                type: "image_url",
                image_url: {
                  url: `data:image/jpeg;base64,${imageBase64}`
                }
              }
            ]
          }
        ],
        max_tokens: 1024,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      console.error('Groq Vision API Error:', data);
      const status = response.status;
      if (status === 401 || status === 403) return "Error: Your Groq key isn't working. Check it in Settings.";
      if (status === 404 || data.error?.code === 'model_not_found') return "Error: This AI model is no longer available. We're updating it — try again shortly.";
      if (status === 429) return "Error: Too many requests right now. Try again in a moment.";
      return `Error: Couldn't reach the AI right now. Check your connection.`;
    }
    return data.choices?.[0]?.message?.content || "Error analyzing image.";
  } catch (error) {
    console.error('Groq vision error:', error);
    return "Error: Couldn't reach the AI right now. Check your connection.";
  }
}
