'use client';

import React, { useState } from 'react';
import { Upload, Play, ExternalLink } from 'lucide-react';

interface VideoUploadProps {
  lessonId: string;
  currentVideoUrl?: string;
  onVideoUploaded?: (videoData: any) => void;
}

export default function VideoUpload({ lessonId, currentVideoUrl, onVideoUploaded }: VideoUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const handleVideoUpload = async (file: File) => {
    setIsUploading(true);
    setError(null);
    setUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append('video', file);
      formData.append('lessonId', lessonId);

      const response = await fetch('/api/lesson/upload-video', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        
        if (response.status === 401) {
          // Need Google authorization
          window.location.href = '/api/auth/google';
          return;
        }
        
        throw new Error(errorData.error || 'Upload failed');
      }

      const result = await response.json();
      
      if (onVideoUploaded) {
        onVideoUploaded(result.video);
      }
      
      setUploadProgress(100);
    } catch (error: any) {
      setError(error.message || 'Failed to upload video');
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('video/')) {
        setError('Please select a valid video file');
        return;
      }

      // Validate file size (max 500MB)
      const maxSize = 500 * 1024 * 1024; // 500MB
      if (file.size > maxSize) {
        setError('Video file size must be less than 500MB');
        return;
      }

      handleVideoUpload(file);
    }
  };

  const handleAuthWithGoogle = () => {
    window.location.href = '/api/auth/google';
  };

  return (
    <div className="space-y-4">
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-6">
        {currentVideoUrl ? (
          <div className="text-center space-y-4">
            <div className="flex items-center justify-center space-x-2">
              <Play className="w-5 h-5 text-green-600" />
              <span className="text-sm text-gray-600">Video đã được tải lên</span>
            </div>
            <button
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 flex items-center space-x-2"
              onClick={() => window.open(currentVideoUrl, '_blank')}
            >
              <ExternalLink className="w-4 h-4" />
              <span>Xem video</span>
            </button>
          </div>
        ) : (
          <div className="text-center">
            <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <div className="text-sm text-gray-600 mb-4">
              Chọn video bài giảng để tải lên Google Drive
            </div>
            <div className="text-xs text-gray-500 mb-4">
              Hỗ trợ: MP4, AVI, MOV (tối đa 500MB)
            </div>
          </div>
        )}

        {!isUploading && (
          <div className="flex justify-center">
            <label htmlFor={`video-upload-${lessonId}`} className="cursor-pointer">
              <button className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 flex items-center space-x-2">
                <Upload className="w-4 h-4" />
                <span>{currentVideoUrl ? 'Thay đổi video' : 'Chọn video'}</span>
              </button>
              <input
                id={`video-upload-${lessonId}`}
                type="file"
                accept="video/*"
                onChange={handleFileSelect}
                className="hidden"
              />
            </label>
          </div>
        )}

        {isUploading && (
          <div className="space-y-2">
            <div className="flex justify-center">
              <div className="flex items-center space-x-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                <span className="text-sm text-gray-600">Đang tải lên...</span>
              </div>
            </div>
            {uploadProgress > 0 && (
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                ></div>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md">
            <div className="text-sm text-red-600">{error}</div>
            {error.includes('authorization') && (
              <button
                className="mt-2 px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
                onClick={handleAuthWithGoogle}
              >
                Đăng nhập Google Drive
              </button>
            )}
          </div>
        )}
      </div>

      <div className="text-xs text-gray-500">
        <p>• Video sẽ được lưu trữ trên Google Drive của bạn</p>
        <p>• Cần quyền truy cập Google Drive để tải lên</p>
        <p>• Video sẽ được đặt chế độ công khai để học sinh có thể xem</p>
      </div>
    </div>
  );
}