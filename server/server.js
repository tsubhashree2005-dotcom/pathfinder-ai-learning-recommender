import express from "express";
import dotenv from "dotenv";

dotenv.config();
const app = express();
app.use(express.json({limit:"1mb"}));

const PORT = process.env.PORT || 8787;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.7-flash";

function buildPrompt(message, context, history=[]) {
  return `You are PathFinder AI, a personalized learning coach.
You MUST ground your answer in the supplied learner context. Do not invent course titles, career requirements, skill levels, progress, assessment scores, or prerequisites. If information is missing, say so.
Your job is to:
1. answer the learner naturally;
2. explain recommendations using skill gaps, career requirements, prerequisites, interests, preferences, feedback and progress;
3. suggest actionable next steps;
4. keep answers concise but useful;
5. never claim to have changed data unless the frontend actually performs the change.

LEARNER CONTEXT:
${JSON.stringify(context, null, 2)}

RECENT CONVERSATION:
${JSON.stringify(history, null, 2)}

LEARNER MESSAGE:
${message}`;
}

app.post("/api/chat", async (req,res)=>{
  const {message,context,history=[]}=req.body||{};
  if(!message) return res.status(400).json({error:"message is required"});
  const key=process.env.GEMINI_API_KEY;
  if(!key) return res.status(503).json({error:"GEMINI_API_KEY is not configured"});
  try{
    const prompt=buildPrompt(message,context,history);
    const url=`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent?key=${encodeURIComponent(key)}`;
    const r=await fetch(url,{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({
        contents:[{role:"user",parts:[{text:prompt}]}],
        generationConfig:{temperature:0.35,maxOutputTokens:700}
      })
    });
    const data=await r.json();
    if(!r.ok) return res.status(r.status).json({error:data?.error?.message||"Gemini request failed"});
    const reply=data?.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("").trim();
    if(!reply) return res.status(502).json({error:"No AI response returned"});
    res.json({reply});
  }catch(err){
    console.error(err);
    res.status(500).json({error:"AI service error"});
  }
});

app.get("/api/health",(req,res)=>res.json({ok:true,aiConfigured:Boolean(process.env.GEMINI_API_KEY),model:MODEL}));
app.listen(PORT,()=>console.log(`PathFinder AI server running on http://localhost:${PORT}`));
