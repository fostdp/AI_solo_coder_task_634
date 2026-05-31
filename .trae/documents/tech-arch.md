## 1. 架构设计

```mermaid
graph TD
    subgraph "前端 (React + Vite)"
        A["Canvas渲染模块"] --> B["参数控制面板"]
        A --> C["数据可视化(ECharts)"]
        D["声学计算引擎"] --> A
        D --> C
        E["快照管理组件"] --> F["API客户端"]
    end
    
    subgraph "后端 (Node.js + Express)"
        G["海洋参数API"] --> H["数据库操作层"]
        I["快照CRUD API"] --> H
        J["计算结果缓存"]
    end
    
    subgraph "数据层"
        K[(SQLite数据库)]
    end
    
    F --> G
    F --> I
    H --> K
```

## 2. 技术描述
- **前端**: React@18 + TypeScript + Vite@5
- **样式**: TailwindCSS@3 + 自定义CSS变量
- **图表**: ECharts@5
- **图标**: Lucide React
- **后端**: Node.js + Express@4
- **数据库**: SQLite + better-sqlite3
- **通信**: RESTful API

## 3. 路由定义
| 路由 | 用途 |
|------|------|
| / | 主模拟页面 |
| /api/ocean-params | 获取/保存海洋参数 |
| /api/snapshots | 获取快照列表 |
| /api/snapshots/:id | 获取/删除特定快照 |
| /api/calculate | 触发声场计算 |

## 4. API 定义

```typescript
// 海洋参数类型
interface OceanParams {
  id?: number;
  frequency: number;           // 频率 Hz
  sourceDepth: number;           // 声源深度 m
  soundSpeedProfile: SoundSpeedPoint[];
  bathymetry: BathymetryPoint[];
  bottomLoss: number;             // 海底损失 dB
  surfaceLoss: number;            // 海面损失 dB
}

interface SoundSpeedPoint {
  depth: number;    // 深度 m
  speed: number; // 声速 m/s
}

interface BathymetryPoint {
  distance: number; // 距离 m
  depth: number; // 深度 m
}

// 声场快照类型
interface Snapshot {
  id?: number;
  name: string;
  createdAt: string;
  params: OceanParams;
  transmissionLoss: number[][];
  arrivalTimes: number[];
  convergenceZones: ConvergenceZone[];
}

interface ConvergenceZone {
  startDistance: number;
  endDistance: number;
  depth: number;
}

// API 响应
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
```

## 5. 数据模型

```mermaid
erDiagram
    OCEAN_PARAMS {
        INTEGER id PK
        REAL frequency
        REAL source_depth
        REAL bottom_loss
        REAL surface_loss
        TEXT sound_speed_profile "JSON"
        TEXT bathymetry "JSON"
    }
    
    SNAPSHOT {
        INTEGER id PK
        VARCHAR name
        DATETIME created_at
        INTEGER params_id FK
        TEXT transmission_loss "JSON"
        TEXT arrival_times "JSON"
        TEXT convergence_zones "JSON"
    }
    
    OCEAN_PARAMS ||--o{ SNAPSHOT : "关联"
```

## 6. 核心计算模块

### 6.1 射线理论计算 (Ray Theory)
- 基于Snell定律计算声线轨迹
- 考虑声速剖面导致的声线弯曲
- 计算反射/折射边界条件
- 输出声线传播路径和传播损失

### 6.2 简正波模型 (Normal Mode)
- 基于波动方程分离变量法
- 计算本征函数和本征值
- 叠加各号简正波计算声场
- 适用于低频、远场计算

### 6.3 传播损失计算
- 球面扩展损失: TL = 20log(r)
- 吸收损失: 基于Thorp公式
- 边界反射损失累加
