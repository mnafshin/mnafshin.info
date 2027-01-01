---
title: 'Training vs Inference'
description: Training is when a model learns by adjusting its weights from examples. Inference is when the finished model uses those frozen weights to answer a new input.
summary: "Training changes a model's weights so it gets better at a task. Inference uses the trained model to produce an answer and does not update those weights. Most people meet AI at inference time, in a chat or an API call."
pubDate: '2027-01-01T09:05:00Z'
section: terms
topic: training-vs-inference
relatedVideos: []
relatedShorts: []
draft: false
---

**Training** is the process that builds a model. **Inference** is the process that uses it. The difference is whether the model's weights are allowed to change.

[How AI learns from data](/terms/how-ai-learns-from-data/) described examples and labels. Training is that learning loop, run at large scale. Inference is what happens later, when you ask a finished model a question.

## Training changes the weights

During training, the system shows the model examples, measures how wrong the output was, and adjusts the weights. For a [neural network](/terms/neural-network/), those adjustments are the whole point of the run.

Training is expensive. A large language model may train for a long time on a large cluster of accelerators. The result is a set of weights, often called a checkpoint. After that, the training run is over.

Training data decides what the model can pick up. If the examples stop at a certain date, the model does not learn later events from that run. That cutoff matters at inference time, when someone asks about yesterday's news.

## Inference uses the weights

Inference feeds a new input into the trained model and reads the output. A chat reply, an image caption, or a spam score is inference. The weights stay fixed during that call.

Inference still costs compute. A large model must do a lot of arithmetic for every answer, which is why serving cost and speed matter. The model is not "learning from your chat" merely because it answered you. A product might separately save chats for later training, but that is a product choice, not what inference itself does.

Some systems adapt a model with extra training on a narrower set of examples. That later step is still training, often called fine-tuning. The everyday chat after that adaptation is inference again.

## Why the distinction helps

When a vendor says a model was trained on public text, that describes the training data, not a live lookup. When an app says it searches your documents before answering, that search happens around inference. The model's weights did not absorb those documents.

The same split explains updates. To change what the base model knows, you train again or fine-tune. To change what it can read right now, you change the prompt, the retrieved documents, or the tools. Those are inference-time inputs.

```mermaid
flowchart TD
  Data["Training examples"] --> Train["Training: adjust weights"]
  Train --> Weights["Saved weights"]
  Ask["A new question"] --> Infer["Inference: use frozen weights"]
  Weights --> Infer
  Infer --> Answer["Answer"]
```

## Sources

- Google Machine Learning Crash Course: [Machine learning basics](https://developers.google.com/machine-learning/crash-course)
- Stanford CRFM: [On the Opportunities and Risks of Foundation Models](https://arxiv.org/abs/2108.07258)
