# StockSense Future Scope: Agentic AI Assistant Architecture (FUTURE_SCOPE.md)

As required by Rule 7 of the Master Build Specification, the Agentic AI Business Assistant is explicitly preserved for future scope while ensuring the v1.0 architecture remains modular and ready for seamless integration.

---

## 1. Decoupled Service Layer for AI Tool Calling

The core design principle enabling future AI tools is that **no business logic or analytics calculation resides inside HTTP route handlers**. 

All operational capabilities live in dedicated services:
- `AnalyticsService`: Computes trends, turnover rates, dead stock, and category profitability.
- `InventoryService`: Manages stock levels, reorder thresholds, and movements.
- `SalesService`: Manages transactional sales and customer demand metrics.

### Future Agentic AI Integration Pattern
```mermaid
graph TD
    UserQuery[User Natural Language Query: 'Which items should I reorder this week?']
    AIAgent[Agentic AI Assistant / LangChain / LlamaIndex]
    
    subgraph "StockSense Modular Service Layer (v1.0)"
        Tool1[AnalyticsService.get_dead_stock]
        Tool2[InventoryService.get_low_stock_alerts]
        Tool3[SalesService.get_sales_trends]
    end
    
    AIAgent -->|Tool Call: check_reorder_needs| Tool2
    AIAgent -->|Tool Call: evaluate_velocity| Tool3
    Tool2 --> AIAgent
    Tool3 --> AIAgent
    AIAgent --> FormattedResponse[Structured Business Advice & Draft Purchase Orders]
```

---

## 2. Roadmap for Future Advanced Capabilities

1. **Demand Forecasting & Seasonal Analysis:**
   - Incorporate time-series forecasting models (SARIMA / Prophet) utilizing the continuous daily sales series provided by `AnalyticsService.get_sales_trends`.
2. **Automated Purchase Order Generation:**
   - AI-driven auto-generation of supplier purchase orders when inventory approaches the `reorder_threshold`, factoring in supplier lead times.
3. **Retrieval-Augmented Generation (RAG) for Business Health Audits:**
   - Vector indexing of `audit_logs` and financial summaries to enable conversational questions: *"What was our highest margin category last quarter?"* or *"Why did inventory turnover dip in August?"*
4. **Dynamic Price Optimization:**
   - Automated elasticity recommendations to clear dead stock without sacrificing gross margins.
