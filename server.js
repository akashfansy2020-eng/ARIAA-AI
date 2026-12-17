
require("dotenv").config();

const express = require("express");
const OpenAI = require("openai");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "8mb" }));

const client = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

app.get("/api/health", (req, res) => {
  res.json({
    online: true,
    apiConfigured: !!client
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!client) {
      return res.status(503).json({
        error: "OPENAI_API_KEY সেট করা হয়নি।"
      });
    }

    const { message, history = [], imageDataUrl } = req.body;

    if (!message && !imageDataUrl) {
      return res.status(400).json({
        error: "একটি প্রশ্ন বা ছবি পাঠান।"
      });
    }

    const messages = [
      {
        role: "system",
        content: "তুমি ARIAA-AI, একজন সহায়ক AI assistant। বাংলাসহ বিভিন্ন ভাষায় উত্তর দেবে। গণিত, কোডিং, সাধারণ জ্ঞান এবং ছবি বিশ্লেষণে সাহায্য করবে। উত্তর হবে স্পষ্ট, নির্ভুল ও দায়িত্বশীল।"
      }
    ];

    for (const item of history.slice(-12)) {
      if (
        ["user", "assistant"].includes(item.role) &&
        typeof item.content === "string"
      ) {
        messages.push({
          role: item.role,
          content: item.content.slice(0, 12000)
        });
      }
    }

    if (imageDataUrl) {
      if (
        typeof imageDataUrl !== "string" ||
        !/^data:image\/(png|jpeg|webp);base64,/.test(imageDataUrl)
      ) {
        return res.status(400).json({
          error: "ছবির ফরম্যাট সঠিক নয়।"
        });
      }

      messages.push({
        role: "user",
        content: [
          {
            type: "text",
            text: message || "এই ছবিটি বিশ্লেষণ করো।"
          },
          {
            type: "image_url",
            image_url: {
              url: imageDataUrl,
              detail: "auto"
            }
          }
        ]
      });
    } else {
      messages.push({
        role: "user",
        content: message
      });
    }

    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages,
      temperature: 0.7
    });

    res.json({
      reply: completion.choices[0].message.content ||
        "দুঃখিত, কোনো উত্তর পাওয়া যায়নি।"
    });

  } catch (error) {
    console.error("ARIAA error:", error.message);

    res.status(500).json({
      error: "AI সার্ভারে সমস্যা হয়েছে। API Key এবং সার্ভার সেটিংস পরীক্ষা করুন।"
    });
  }
});

app.listen(PORT, () => {
  console.log(`ARIAA-AI running on port ${PORT}`);
});
