import React from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AlbumProvider } from './context/AlbumContext'
import { Header } from './components/Header'
import { AlbumList } from './components/AlbumList'
import { AlbumDetail } from './components/AlbumDetail'
import { UploadPhoto } from './components/UploadPhoto'
import { CreateAlbum } from './components/CreateAlbum'
import { ToastContainer } from './components/ToastContainer'

export const AppRoutes: React.FC = () => (
  <div className="app-shell">
    <Header />
    <main className="app-main container">
      <Routes>
        <Route path="/" element={<AlbumList />} />
        <Route path="/albums/:albumId" element={<AlbumDetail />} />
        <Route path="/upload" element={<UploadPhoto />} />
        <Route path="/create" element={<CreateAlbum />} />
        <Route path="/albums/new" element={<CreateAlbum />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </main>
    <ToastContainer />
  </div>
)

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AlbumProvider>
        <AppRoutes />
      </AlbumProvider>
    </BrowserRouter>
  )
}

export default App
