// app/utils/ai.ts
import { loadBotSettings } from "./storage";

export function localBotReply(userMessage: string) {
  const m = userMessage.toLowerCase();
  if (m.includes("hello") || m.includes("hi")) return "Hi! How can I help?";
  if (m.includes("good day") || m.includes("day")) return "Good day! How can I help?";
  if (m.includes("are you around") || m.includes("day")) return "Good day! yes i'm around";
  if (m.includes("i need your assistant") || m.includes("assistant")) return "Okay! i will be with you shortly";
  if (m.includes("i want to see you ") || m.includes("see")) return "Okay! just give me some litle time";
  if (m.includes("where are you") || m.includes("where")) return "Hi! I'm in Abuja and you?";
  if (m.includes("time")) return `It is ${new Date().toLocaleTimeString()}`;
  if (m.includes("joke")) return "Why did the developer go broke? He used up all his cache 😂";
  if (m.includes("help")) return "Try: backup, settings, or send me a message.";
  return `Auto-reply: I got "${userMessage}"`;
}

export async function generateBotReply(userMessage: string) {
  const settings = await loadBotSettings();
  if (settings?.useExternalAI && settings?.aiApiKey) {
    // TODO: implement external API call here if you add a key
    return localBotReply(userMessage);
  }
  return localBotReply(userMessage);
}