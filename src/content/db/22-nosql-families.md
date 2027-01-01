---
title: "NoSQL families and when to choose them"
description: "A practical map of key-value, document, wide-column, and graph stores, and when a relational database is still the better default for backend data."
summary: "NoSQL stores trade the relational model's joins and constraints for a data shape that matches one access pattern. Choose a family from the queries you must serve, and keep PostgreSQL when the data is relational and the rules must be enforced in one place."
pubDate: '2027-01-01T10:45:00+01:00'
section: db
topic: nosql-families
draft: false
---

**NoSQL** is a loose name for databases that are not primarily relational. The useful question is not "SQL or NoSQL". It is which data shape and which queries you have. The shop in this series stays on PostgreSQL because orders, customers, and products are related facts with constraints. Other workloads fit a different family.

## Key-value stores

A **key-value** store returns a value when you already know the key. Redis, from article 20, is the example already on this path. It is a good fit for a session, a cache entry, or a rate counter.

It is a poor fit when you need to ask "all orders for this customer last month" and the store has no secondary access path. If the only question is lookup by id, a key-value store can be enough. If you need ad hoc filters, it usually is not.

## Document stores

A **document** store keeps a record as a JSON-like document. Related data that is always read together can live inside one document, so a read does not join several tables. MongoDB is a common example.

Documents fit product catalogs or content whose fields vary. They fit less well when the same fact is shared by many documents and must stay consistent, such as a customer email used by orders, invoices, and support. Embedding copies the fact. Referencing brings back joins, which the document model does not enforce the way a foreign key does.

A single-document update can be atomic. An update that must change several documents needs a transaction or a careful design. Check that the store you choose actually gives you the transaction boundary you assumed.

## Wide-column stores

A **wide-column** store, such as Cassandra, organizes data by the queries it must answer. You design the table around the partition key and the clustering order, and you often store the same fact more than once so each query can be served from one partition.

That model can take a very high write rate across many nodes. The cost is that a query you did not design for may be impractical, and joins are not the tool. Choose it when the access pattern is known, narrow, and large. Do not choose it to avoid learning indexes on a relational table that is still small.

## Graph stores

A **graph** store keeps nodes and relationships as first-class data. It fits questions that walk many hops: "which products are bought together by customers who also bought this", or a permission graph. Neo4j is a common example.

If the walk is one join deep, PostgreSQL already does that well. A graph store earns its place when the depth and the shape of the relationships are the workload, not when the data merely has foreign keys.

## When PostgreSQL stays the default

Stay with the relational database when:

- Several entities share facts and those facts must stay consistent.
- You need constraints, transactions, and ad hoc queries.
- The team can already operate PostgreSQL, and the table is not past what indexes, replicas, and partitions can handle.

Use another family for a bounded job beside it: Redis for cache and coordination, a search index for text search, an object store for files. That mix is ordinary. Moving the system of record is the decision that needs the access pattern written down first.

```mermaid
flowchart TD
  Q["What query must be fast?"] --> Rel{"Related facts and constraints?"}
  Rel -->|yes| Pg["PostgreSQL"]
  Rel -->|no| Key{"Lookup only by key?"}
  Key -->|yes| Kv["Key-value"]
  Key -->|no| Doc{"One document read together?"}
  Doc -->|yes| D["Document store"]
  Doc -->|no| Other["Wide-column or graph,<br/>from the access pattern"]
```

## Recap

- **Key-value** stores serve lookup by a known key.
- **Document** stores serve records that are read as one document.
- **Wide-column** stores serve a known, high-volume access pattern.
- **Graph** stores serve multi-hop relationship walks.
- Keep **PostgreSQL** as the system of record when the data is relational. Add another store for a specific job.

## Sources

- Martin Fowler: [NoSQL Distilled](https://martinfowler.com/books/nosql.html)
- Microsoft Learn: [Non-relational data stores](https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/data-store-overview)
- MongoDB Documentation: [Data Modeling](https://www.mongodb.com/docs/manual/data-modeling/)
- Apache Cassandra Documentation: [Data modeling](https://cassandra.apache.org/doc/latest/cassandra/developing/data-modeling/intro.html)
- Neo4j Documentation: [Graph database concepts](https://neo4j.com/docs/getting-started/appendix/graphdb-concepts/)
