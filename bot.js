import TelegramBot from 'node-telegram-bot-api';
import { createClient } from '@supabase/supabase-js';

// إعداد Supabase
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

// إعداد البوت
const bot = new TelegramBot(process.env.BOT_TOKEN, { polling: true });

// إضافة مستخدم جديد إذا لم يكن موجود
async function getOrCreateUser(tg_id, username) {
  let { data: user } = await supabase
    .from("users")
    .select("*")
    .eq("tg_id", tg_id)
    .maybeSingle();

  if(!user){
    let { data: insert } = await supabase
      .from("users")
      .insert({ tg_id, username })
      .select()
      .maybeSingle();
    user = insert;
  }
  return user;
}

// أوامر البوت
bot.onText(/\/start/, async (msg) => {
  const chatId = msg.chat.id;
  await getOrCreateUser(chatId, msg.chat.username);
  bot.sendMessage(chatId, "أهلاً! يمكنك عرض المهام أو طلب المساعدة باستخدام /help");
});

bot.onText(/\/help/, (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId, `
أوامر البوت:
/add_task - إضافة مهمة جديدة
/list_users - عرض المستخدمين ونقاطهم
/user_tasks <tg_id> - عرض عدد المهام المنجزة للمستخدم
`);
});

// إضافة مهمة جديدة
bot.onText(/\/add_task/, async (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId, "أرسل المهمة بهذا الشكل:\nالعربي|الإنجليزي|tg_sub/tg_join/visit_link|الرابط|النقاط");
});

// استقبال رسالة لإضافة المهمة
bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text;

  if(text.includes('|')){
    const [title_ar, title_en, task_type, meta_val, points] = text.split('|');
    await supabase.from('tasks').insert([{
      title_ar,
      title_en,
      task_type,
      meta: { url: meta_val },
      points: parseInt(points),
      active: true
    }]);
    bot.sendMessage(chatId, "تمت إضافة المهمة بنجاح!");
  }
});

// عرض المستخدمين
bot.onText(/\/list_users/, async (msg) => {
  const chatId = msg.chat.id;
  const { data: users } = await supabase.from('users').select("*");
  let text = "قائمة المستخدمين:\n";
  users.forEach(u => {
    text += `${u.username || u.tg_id} - نقاط: ${u.points}\n`;
  });
  bot.sendMessage(chatId, text);
});

// عرض المهام المنجزة لمستخدم
bot.onText(/\/user_tasks (.+)/, async (msg, match) => {
  const tg_id = match[1];
  const { data: user } = await supabase.from('users').select("*").eq("tg_id", tg_id).maybeSingle();
  if(!user) return bot.sendMessage(msg.chat.id, "المستخدم غير موجود");

  const { data: tasks } = await supabase.from('user_tasks').select("*").eq("user_id", user.id);
  bot.sendMessage(msg.chat.id, `عدد المهام المنجزة: ${tasks.length}`);
});
