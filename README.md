# 私人相册（Private Photo Album）

基于 React + Vite + TypeScript 的个人本地相册应用，采用暗色主题与响应式设计，所有照片以 base64 持久化存储在浏览器本地。

## 核心功能

- **分类相册管理**：创建相册（含表单校验与重名检测）、相册网格展示、关键词搜索、设置相册封面、删除相册。
- **多文件上传**：支持拖拽/点击选择多张照片（JPG / PNG / GIF，单张最大 5MB），严格校验格式与大小。
- **缩略图优化与懒加载**：上传时逐张异步读取 base64 并基于 Canvas 自动生成缩略图；照片网格支持 `IntersectionObserver` + `loading="lazy"` 懒加载。
- **照片预览与下载**：全屏暗色灯箱预览原图，支持上一张/下一张切换、键盘快捷键（`←` / `→` / `Esc`）、点击缩放以及一键下载原图。
- **本地存储与容量提醒**：优先使用 IndexedDB（自动降级到 localStorage），实时统计占用空间并在接近/超过 5MB 时给出清晰提示。

## 开发与测试

```bash
npm install
npm run dev      # 启动开发服务器
npm run test     # 运行单元与组件测试
npm run build    # TypeScript 类型检查 + 生产构建
```
