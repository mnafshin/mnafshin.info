---
title: 'What Is a Neural Network?'
description: A neural network is a program that learns by adjusting many small numeric weights, stacked in layers, until it turns an input into a useful output.
summary: "A neural network is a stack of layers that turn an input into an output by multiplying and adding learned weights. Training adjusts those weights from examples. The same idea sits underneath today's language models."
pubDate: '2027-01-01T09:00:00Z'
section: terms
topic: neural-network
relatedVideos: []
relatedShorts: []
draft: false
---

A **neural network** is a program that learns a task by adjusting many numeric **weights**. It is loosely inspired by neurons in the brain, but it is not a brain. It is layers of arithmetic: take numbers in, multiply and add them, and pass the result on.

You already met the wider family in [AI vs machine learning vs deep learning](/terms/ai-vs-ml-vs-dl-vs-genai/). Deep learning means neural networks with many layers. A large language model is one very large neural network trained on text.

## From input to output

Suppose the task is to guess whether a short product review is positive. The input is not the sentence itself at first. The sentence is turned into numbers. The network then passes those numbers through layers.

Each layer does a similar job. It combines its inputs using weights, then applies a small non-linear step called an **activation**. Without that step, stacking layers would collapse into one linear formula, and the network could not learn more complicated patterns.

Early layers tend to catch simple cues. Later layers combine those cues into the answer the task needs. For the review, the last layer might output a score for "positive" and a score for "negative".

## Weights are what training changes

At the start, the weights are essentially random guesses. Training shows the network an example, compares its output with the right answer, and nudges the weights so the next guess is a little closer. That nudge is computed by **backpropagation**, which measures how much each weight contributed to the error.

One example barely changes anything. Training repeats the process over a huge number of examples. [How AI learns from data](/terms/how-ai-learns-from-data/) describes the supervised setup this review task uses: each example comes with a label.

After training, the weights are the model. Running the network on a new review, without changing the weights, is **inference**.

## Why "deep" matters, and what it does not mean

More layers let the network build richer internal features. That is why modern systems are deep. Depth alone does not make a network understand the world. It finds patterns that helped on its training data. If the data is narrow or biased, the network learns that too.

A neural network also does not store facts as a tidy table. What it "knows" is spread across the weights. That is one reason a language model can sound fluent and still be wrong, which [hallucination](/terms/what-is-an-ai-hallucination/) covers later.

## Recap in one picture

```mermaid
flowchart TD
  In["Input numbers"] --> L1["Layer 1<br/>weights + activation"]
  L1 --> L2["Layer 2<br/>weights + activation"]
  L2 --> Out["Output scores"]
  Out --> Err["Compare with the right answer"]
  Err --> Nudge["Nudge the weights"]
```

## Sources

- Google Machine Learning Crash Course: [Neural networks](https://developers.google.com/machine-learning/crash-course/neural-networks)
- Michael Nielsen: [Neural Networks and Deep Learning](http://neuralnetworksanddeeplearning.com/)
