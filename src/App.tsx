/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { 
  Upload, 
  Sparkles, 
  Download, 
  RefreshCcw, 
  Image as ImageIcon,
  Type as TypeIcon,
  X,
  Check,
  Undo,
  Redo,
  Share2,
  Twitter,
  Facebook,
  Instagram,
  Smile,
  Trash2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Link as LinkIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Common meme templates
const MEME_TEMPLATES = [
  { id: 'distracted_boyfriend', name: 'Distracted Boyfriend', url: 'https://imgflip.com/s/meme/Distracted-Boyfriend.jpg' },
  { id: 'drake_hotline_bling', name: 'Hotline Bling', url: 'https://imgflip.com/s/meme/Drake-Hotline-Bling.jpg' },
  { id: 'two_buttons', name: 'Two Buttons', url: 'https://imgflip.com/s/meme/Two-Buttons.jpg' },
  { id: 'change_my_mind', name: 'Change My Mind', url: 'https://imgflip.com/s/meme/Change-My-Mind.jpg' },
  { id: 'woman_yelling_cat', name: 'Woman Yelling at Cat', url: 'https://imgflip.com/s/meme/Woman-Yelling-At-Cat.jpg' },
  { id: 'expanding_brain', name: 'Expanding Brain', url: 'https://imgflip.com/s/meme/Expanding-Brain.jpg' },
];

const STICKER_LIBRARY = [
  { id: 'sunglasses', type: 'emoji', value: '😎' },
  { id: 'fire', type: 'emoji', value: '🔥' },
  { id: 'laugh', type: 'emoji', value: '😂' },
  { id: 'pout', type: 'emoji', value: '😡' },
  { id: 'thinking', type: 'emoji', value: '🤔' },
  { id: 'ok', type: 'emoji', value: '👌' },
  { id: 'mindblown', type: 'emoji', value: '🤯' },
  { id: 'clown', type: 'emoji', value: '🤡' },
  { id: 'poop', type: 'emoji', value: '💩' },
  { id: 'alien', type: 'emoji', value: '👽' },
  { id: 'cat_heart', type: 'emoji', value: '😻' },
  { id: 'money', type: 'emoji', value: '🤑' },
];

const FONT_FAMILIES = [
  { name: 'Impact (Classic)', value: 'Impact, sans-serif' },
  { name: 'Modern Impact', value: 'Oswald, sans-serif' },
  { name: 'Comic/Hero', value: 'Bangers, cursive' },
  { name: 'Handwritten', value: 'Permanent Marker, cursive' },
  { name: 'Typewriter', value: 'Special Elite, system-ui' },
  { name: 'Clean Sans', value: 'Inter, sans-serif' },
];

const OUTLINE_STYLES = [
  { name: 'Solid', value: 'solid', dash: [] },
  { name: 'Dashed', value: 'dashed', dash: [10, 5] },
  { name: 'Dotted', value: 'dotted', dash: [2, 4] },
];

const IMAGE_FILTERS = [
  { name: 'None', label: 'None', value: 'none' },
  { name: 'Grayscale', label: 'B&W', value: 'grayscale(100%)' },
  { name: 'Sepia', label: 'Sepia', value: 'sepia(100%)' },
  { name: 'Invert', label: 'Invert', value: 'invert(100%)' },
  { name: 'Blur', label: 'Blur', value: 'blur(3px)' },
  { name: 'Vibrant', label: 'Sat', value: 'saturate(200%)' },
];

interface StickerInstance {
  id: string;
  value: string;
  type: 'emoji' | 'image';
  x: number;
  y: number;
  size: number;
  rotation: number;
}

interface MemeState {
  image: string | null;
  topText: string;
  bottomText: string;
  outlineColor: string;
  outlineThickness: number;
  fontSizeMultiplier: number;
  fontFamily: string;
  activeFilter: string;
  showWatermark: boolean;
  stickers: StickerInstance[];
  textBgColor: string;
  textBgOpacity: number;
  outlineStyle: string;
  textAlign: 'left' | 'center' | 'right';
}

export default function App() {
  const [image, setImage] = useState<string | null>(null);
  const [topText, setTopText] = useState('');
  const [bottomText, setBottomText] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeInput, setActiveInput] = useState<'top' | 'bottom'>('top');
  const [outlineColor, setOutlineColor] = useState('#000000');
  const [outlineThickness, setOutlineThickness] = useState(2);
  const [fontSizeMultiplier, setFontSizeMultiplier] = useState(1.0);
  const [fontFamily, setFontFamily] = useState(FONT_FAMILIES[0].value);
  const [activeFilter, setActiveFilter] = useState(IMAGE_FILTERS[0].value);
  const [showWatermark, setShowWatermark] = useState(true);
  const [outlineStyle, setOutlineStyle] = useState('solid');
  const [isComparing, setIsComparing] = useState(false);
  const [templateSearch, setTemplateSearch] = useState('');
  const [stickers, setStickers] = useState<StickerInstance[]>([]);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [textBgColor, setTextBgColor] = useState('#000000');
  const [textBgOpacity, setTextBgOpacity] = useState(0);
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('center');

  // Dragging state
  const [dragState, setDragState] = useState<{
    id: string;
    type: 'move' | 'resize' | 'rotate';
    startX: number;
    startY: number;
    startSize: number;
    startRotation: number;
    startPos: { x: number; y: number };
  } | null>(null);

  // History for Undo/Redo
  const [history, setHistory] = useState<MemeState[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const isInternalStateUpdate = useRef(false);

  const getCurrentState = (): MemeState => ({
    image,
    topText,
    bottomText,
    outlineColor,
    outlineThickness,
    fontSizeMultiplier,
    fontFamily,
    activeFilter,
    showWatermark,
    stickers,
    textBgColor,
    textBgOpacity,
    outlineStyle,
    textAlign,
  });

  const pushToHistory = (newState: MemeState) => {
    if (isInternalStateUpdate.current) return;

    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      // Only push if different from last state
      const lastState = newHistory[newHistory.length - 1];
      if (lastState && JSON.stringify(lastState) === JSON.stringify(newState)) {
        return prev;
      }
      const updatedHistory = [...newHistory, newState].slice(-50);
      setHistoryIndex(updatedHistory.length - 1);
      return updatedHistory;
    });
  };

  // Debounced history push for text/slider inputs
  const historyTimeoutRef = useRef<NodeJS.Timeout>(null);

  useEffect(() => {
    if (isInternalStateUpdate.current) {
      isInternalStateUpdate.current = false;
      return;
    }

    if (historyTimeoutRef.current) clearTimeout(historyTimeoutRef.current);
    
    // Immediate push for image/template/filter changes
    // Debounced for text/sliders
    const currentState = getCurrentState();
    
    // Initialize history if empty
    if (history.length === 0 && image) {
      setHistory([currentState]);
      setHistoryIndex(0);
      return;
    }

    historyTimeoutRef.current = setTimeout(() => {
      pushToHistory(currentState);
    }, 500);

    return () => {
      if (historyTimeoutRef.current) clearTimeout(historyTimeoutRef.current);
    };
  }, [image, topText, bottomText, outlineColor, outlineThickness, fontSizeMultiplier, fontFamily, activeFilter, showWatermark, stickers, textBgColor, textBgOpacity]);

  const undo = () => {
    if (historyIndex > 0) {
      const prevIdx = historyIndex - 1;
      const prevState = history[prevIdx];
      isInternalStateUpdate.current = true;
      applyState(prevState);
      setHistoryIndex(prevIdx);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const nextIdx = historyIndex + 1;
      const nextState = history[nextIdx];
      isInternalStateUpdate.current = true;
      applyState(nextState);
      setHistoryIndex(nextIdx);
    }
  };

  const applyState = (state: MemeState) => {
    setImage(state.image);
    setTopText(state.topText);
    setBottomText(state.bottomText);
    setOutlineColor(state.outlineColor);
    setOutlineThickness(state.outlineThickness);
    setFontSizeMultiplier(state.fontSizeMultiplier);
    setFontFamily(state.fontFamily);
    setActiveFilter(state.activeFilter);
    setShowWatermark(state.showWatermark);
    setStickers(state.stickers || []);
    setTextBgColor(state.textBgColor || '#000000');
    setTextBgOpacity(state.textBgOpacity ?? 0);
    setOutlineStyle(state.outlineStyle || 'solid');
    setTextAlign(state.textAlign || 'center');
  };
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize Gemini
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImage(event.target?.result as string);
        setSuggestions([]);
        setActiveFilter(IMAGE_FILTERS[0].value);
        setStickers([]);
      };
      reader.readAsDataURL(file);
    }
  };

  const selectTemplate = (url: string) => {
    setImage(url);
    setSuggestions([]);
    setActiveFilter(IMAGE_FILTERS[0].value);
    setStickers([]);
  };

  const addSticker = (sticker: typeof STICKER_LIBRARY[0]) => {
    const newSticker: StickerInstance = {
      id: `${sticker.id}-${Date.now()}`,
      value: sticker.value,
      type: sticker.type as 'emoji' | 'image',
      x: 50, // Percent
      y: 50, // Percent
      size: 15, // Percent of canvas width
      rotation: 0,
    };
    setStickers(prev => [...prev, newSticker]);
    setSelectedStickerId(newSticker.id);
  };

  const removeSticker = (id: string) => {
    setStickers(prev => prev.filter(s => s.id !== id));
    if (selectedStickerId === id) setSelectedStickerId(null);
  };

  const updateSticker = (id: string, updates: Partial<StickerInstance>) => {
    setStickers(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
  };

  const handleCanvasMouseDown = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    
    const mouseX = ((clientX - rect.left) / rect.width) * 100;
    const mouseY = ((clientY - rect.top) / rect.height) * 100;

    // Check for controls first (on selected sticker)
    if (selectedStickerId) {
      const sticker = stickers.find(s => s.id === selectedStickerId);
      if (sticker) {
        const rad = (sticker.rotation * Math.PI) / 180;
        const rectSize = sticker.size * 1.2;
        
        // Resize Handle (bottom right)
        const relResizeX = rectSize / 2;
        const relResizeY = rectSize / 2;
        const resizeX = sticker.x + (relResizeX * Math.cos(rad) - relResizeY * Math.sin(rad));
        const resizeY = sticker.y + (relResizeX * Math.sin(rad) + relResizeY * Math.cos(rad));
        
        // Distances in canvas units %
        const distResize = Math.sqrt(Math.pow(mouseX - resizeX, 2) + Math.pow(mouseY - resizeY, 2));

        if (distResize < 5) {
          setDragState({
            id: sticker.id,
            type: 'resize',
            startX: mouseX,
            startY: mouseY,
            startSize: sticker.size,
            startRotation: sticker.rotation,
            startPos: { x: sticker.x, y: sticker.y }
          });
          return;
        }

        // Rotation Handle (top)
        const relRotateX = 0;
        const relRotateY = - (rectSize / 2 + 10); // Offset above
        const rotateX = sticker.x + (relRotateX * Math.cos(rad) - relRotateY * Math.sin(rad));
        const rotateY = sticker.y + (relRotateX * Math.sin(rad) + relRotateY * Math.cos(rad));

        const distRotate = Math.sqrt(Math.pow(mouseX - rotateX, 2) + Math.pow(mouseY - rotateY, 2));
        
        if (distRotate < 5) {
          setDragState({
            id: sticker.id,
            type: 'rotate',
            startX: mouseX,
            startY: mouseY,
            startSize: sticker.size,
            startRotation: sticker.rotation,
            startPos: { x: sticker.x, y: sticker.y }
          });
          return;
        }
      }
    }

    // Check for sticker click (hit test)
    // iterate backwards to select the top-most sticker
    for (let i = stickers.length - 1; i >= 0; i--) {
      const s = stickers[i];
      const dist = Math.sqrt(Math.pow(mouseX - s.x, 2) + Math.pow(mouseY - s.y, 2));
      const hitRadius = s.size / 2;
      
      if (dist < hitRadius) {
        setSelectedStickerId(s.id);
        setDragState({
          id: s.id,
          type: 'move',
          startX: mouseX,
          startY: mouseY,
          startSize: s.size,
          startPos: { x: s.x, y: s.y }
        });
        return;
      }
    }

    setSelectedStickerId(null);
  };

  const handleCanvasMouseMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!dragState) return;
    
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    
    const mouseX = ((clientX - rect.left) / rect.width) * 100;
    const mouseY = ((clientY - rect.top) / rect.height) * 100;

    if (dragState.type === 'move') {
      const dx = mouseX - dragState.startX;
      const dy = mouseY - dragState.startY;
      updateSticker(dragState.id, {
        x: Math.max(0, Math.min(100, dragState.startPos.x + dx)),
        y: Math.max(0, Math.min(100, dragState.startPos.y + dy))
      });
    } else if (dragState.type === 'resize') {
      const dx = mouseX - dragState.startX;
      const dy = mouseY - dragState.startY;
      // Use both dx and dy for scaling
      const delta = (dx + dy) / 2;
      updateSticker(dragState.id, {
        size: Math.max(5, Math.min(80, dragState.startSize + delta * 2))
      });
    } else if (dragState.type === 'rotate') {
      const sticker = stickers.find(s => s.id === dragState.id);
      if (!sticker) return;
      
      const dx = mouseX - sticker.x;
      const dy = mouseY - sticker.y;
      const angleRad = Math.atan2(dy, dx);
      const angleDeg = (angleRad * 180 / Math.PI) + 90;
      
      updateSticker(dragState.id, {
        rotation: angleDeg
      });
    }
  };

  const handleCanvasMouseUp = () => {
    setDragState(null);
  };

  const generateMagicCaptions = async () => {
    if (!image) return;
    setIsLoading(true);
    setSuggestions([]);

    try {
      // Remove data:image/xxx;base64, prefix
      const base64Data = image.split(',')[1] || image;
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: "image/jpeg",
                data: base64Data
              }
            },
            {
              text: "You are a meme expert. Analyze the provided image and generate 5 funny, viral, and culturally relevant meme captions. The captions should be concise and punchy. Return them as a JSON array of strings. Only return the JSON array, no extra text."
            }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        }
      });

      const result = JSON.parse(response.text || '[]');
      setSuggestions(result);
    } catch (error) {
      console.error("Magic Caption Error:", error);
      setSuggestions(["Failed to get AI ideas. Try again!"]);
    } finally {
      setIsLoading(false);
    }
  };

  const applyCaption = (caption: string) => {
    if (activeInput === 'top') {
      setTopText(caption);
    } else {
      setBottomText(caption);
    }
  };

  const downloadMeme = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `meme-${Date.now()}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  const shareMeme = async (platform?: 'twitter' | 'facebook' | 'instagram') => {
    if (!canvasRef.current) return;

    const dataUrl = canvasRef.current.toDataURL('image/png');
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], 'meme.png', { type: 'image/png' });

    // Web Share API (Best for Mobile & supporting images)
    if (!platform && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'Check out my meme!',
          text: 'Generated with Oh My Meme AI',
        });
        return;
      } catch (err) {
        if ((err as Error).name !== 'AbortError') console.error('Share failed:', err);
      }
    }

    // Platform Specific Fallbacks (URL Intents)
    const text = encodeURIComponent('Check out this meme I made with Oh My Meme AI!');
    const url = encodeURIComponent(window.location.href);

    switch (platform) {
      case 'twitter':
        window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}`, '_blank');
        break;
      case 'facebook':
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, '_blank');
        break;
      case 'instagram':
        // Instagram doesn't have a web share intent for images. 
        // We notify the user to download.
        alert('To share on Instagram: Download the meme and upload it to your story or feed!');
        downloadMeme();
        break;
      default:
        // Copy link fallback
        navigator.clipboard.writeText(window.location.href);
        alert('Link copied to clipboard!');
    }
  };

  // Draw on canvas whenever state changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !image) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = image;

    img.onload = () => {
      // Scale canvas to image aspect ratio
      const maxWidth = 800;
      const scale = Math.min(1, maxWidth / img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;

      // Draw image with filter
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      if (isComparing) {
        ctx.filter = 'none';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      } else {
        ctx.filter = activeFilter;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        ctx.filter = 'none'; // Reset filter for text

        // Setup text style (Standard Meme Style)
        ctx.fillStyle = 'white';
        ctx.strokeStyle = outlineColor;
        ctx.lineWidth = (canvas.width / 50) * (outlineThickness / 2);
        
        // Apply Dash Pattern
        const dashPattern = OUTLINE_STYLES.find(s => s.value === outlineStyle)?.dash || [];
        ctx.setLineDash(dashPattern);
        
        ctx.textAlign = textAlign;
        
        const fontSize = (canvas.width / 12) * fontSizeMultiplier;
        ctx.font = `bold ${fontSize}px ${fontFamily}`;

        const drawText = (text: string, y: number) => {
          const words = text.toUpperCase().split(' ');
          let line = '';
          const lines = [];
          const padding = 20;

          for (let n = 0; n < words.length; n++) {
            const testLine = line + words[n] + ' ';
            const metrics = ctx.measureText(testLine);
            if (metrics.width > canvas.width - padding && n > 0) {
              lines.push(line);
              line = words[n] + ' ';
            } else {
              line = testLine;
            }
          }
          lines.push(line);

          // Draw background if opacity > 0
          if (textBgOpacity > 0) {
            const totalHeight = lines.length * fontSize;
            const bgX = 0;
            const bgY = ctx.textBaseline === 'top' ? y - 10 : y - totalHeight - 10;
            
            // Convert hex to rgba
            const r = parseInt(textBgColor.slice(1, 3), 16);
            const g = parseInt(textBgColor.slice(3, 5), 16);
            const b = parseInt(textBgColor.slice(5, 7), 16);
            
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${textBgOpacity})`;
            ctx.fillRect(bgX, bgY, canvas.width, totalHeight + 20);
            ctx.fillStyle = 'white'; // Reset for text
          }

          let xPos = canvas.width / 2;
          if (textAlign === 'left') xPos = padding;
          if (textAlign === 'right') xPos = canvas.width - padding;

          lines.forEach((l, index) => {
            const ly = y + (index * fontSize);
            ctx.strokeText(l.trim(), xPos, ly);
            
            // Text itself should NOT be dashed
            ctx.setLineDash([]);
            ctx.fillText(l.trim(), xPos, ly);
            // Restore dash for next possible stroke
            ctx.setLineDash(dashPattern);
          });
        };

        // Top text (positioned slightly down)
        if (topText) {
          ctx.textBaseline = 'top';
          drawText(topText, 20);
        }

        // Bottom text (positioned from bottom up)
        if (bottomText) {
          ctx.textBaseline = 'bottom';
          // Estimate number of lines to position from bottom
          const words = bottomText.toUpperCase().split(' ');
          let tempLine = '';
          let lineCount = 1;
          for (let n = 0; n < words.length; n++) {
            const testLine = tempLine + words[n] + ' ';
            if (ctx.measureText(testLine).width > canvas.width - 20 && n > 0) {
              lineCount++;
              tempLine = words[n] + ' ';
            } else {
              tempLine = testLine;
            }
          }
          const bottomY = canvas.height - (lineCount - 1) * fontSize - 20;
          drawText(bottomText, bottomY);
        }

        // Stickers
        stickers.forEach((sticker) => {
          if (sticker.type === 'emoji') {
            const stickerSize = (canvas.width / 100) * sticker.size;
            const x = (canvas.width / 100) * sticker.x;
            const y = (canvas.height / 100) * sticker.y;

            ctx.save();
            ctx.translate(x, y);
            ctx.rotate((sticker.rotation * Math.PI) / 180);

            ctx.font = `${stickerSize}px serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            
            // Draw selection highlight/handle
            if (selectedStickerId === sticker.id && !isComparing) {
              ctx.strokeStyle = '#00FF00';
              ctx.lineWidth = 2;
              ctx.setLineDash([5, 5]);
              const rectSize = stickerSize * 1.2;
              ctx.strokeRect(-rectSize/2, -rectSize/2, rectSize, rectSize);
              
              // Handles
              ctx.setLineDash([]);
              
              // Resize Handle (bottom right)
              ctx.fillStyle = '#00FF00';
              ctx.beginPath();
              ctx.arc(rectSize/2, rectSize/2, 6, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();

              // Rotation Handle (top)
              ctx.strokeStyle = '#FF00FF';
              ctx.beginPath();
              ctx.moveTo(0, -rectSize/2);
              ctx.lineTo(0, -rectSize/2 - 10);
              ctx.stroke();

              ctx.fillStyle = '#FF00FF';
              ctx.beginPath();
              ctx.arc(0, -rectSize/2 - 10, 6, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }

            ctx.fillStyle = 'black';
            ctx.fillText(sticker.value, 0, 0);
            ctx.restore();
          }
        });

        // Watermark
        if (showWatermark) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
          ctx.lineWidth = 1;
          ctx.font = `italic ${canvas.width / 40}px "Cormorant Garamond", serif`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'bottom';
          ctx.strokeText('Oh My Meme!', canvas.width - 10, canvas.height - 10);
          ctx.fillText('Oh My Meme!', canvas.width - 10, canvas.height - 10);
        }
      }
    };
  }, [image, topText, bottomText, outlineColor, outlineThickness, outlineStyle, fontSizeMultiplier, fontFamily, textAlign, activeFilter, showWatermark, stickers, textBgColor, textBgOpacity, isComparing]);

  return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#141414] font-sans selection:bg-black selection:text-white pb-20">
      {/* Header */}
      <header className="border-b border-black p-6 flex justify-between items-center bg-white sticky top-0 z-50">
        <h1 className="text-2xl italic font-serif flex items-center gap-2">
          Oh My Meme AI <Sparkles className="w-5 h-5 text-yellow-500 fill-yellow-500" />
        </h1>
        <div className="flex gap-2">
          <div className="flex border border-black h-fit mr-2">
             <button
               disabled={historyIndex <= 0}
               onClick={undo}
               className="p-2 border-r border-black hover:bg-black hover:text-white transition-colors disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-black"
               title="Undo"
             >
               <Undo className="w-4 h-4" />
             </button>
             <button
               disabled={historyIndex >= history.length - 1}
               onClick={redo}
               className="p-2 hover:bg-black hover:text-white transition-colors disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-black"
               title="Redo"
             >
               <Redo className="w-4 h-4" />
             </button>
          </div>
          <button 
            onClick={() => { 
              setImage(null); 
              setTopText(''); 
              setBottomText(''); 
              setSuggestions([]); 
              setHistory([]);
              setHistoryIndex(-1);
            }}
            className="px-4 py-2 border border-black hover:bg-black hover:text-white transition-colors text-sm uppercase tracking-wider"
            title="Clear all progress and start from scratch"
          >
            Reset
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 md:p-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Left Column: Canvas & Preview */}
        <section className="space-y-6">
          <div className="bg-white border-2 border-black shadow-[8px_8px_0px_rgba(0,0,0,1)] p-4 min-h-[400px] flex items-center justify-center relative overflow-hidden group">
            {!image ? (
              <div 
                onClick={() => fileInputRef.current?.click()}
                className="text-center cursor-pointer p-12 w-full h-full border-2 border-dashed border-gray-300 hover:border-black transition-all group/upload"
              >
                <div className="mb-4 inline-block p-4 rounded-full bg-gray-50 group-hover/upload:bg-gray-100">
                  <Upload className="w-12 h-12 text-gray-400 group-hover/upload:text-black" />
                </div>
                <h3 className="text-xl font-medium mb-1">Select an Image</h3>
                <p className="text-gray-500 text-sm">Upload a photo or choose a template below</p>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  accept="image/*" 
                  onChange={handleFileUpload} 
                />
              </div>
            ) : (
              <div className="relative w-full max-h-[70vh] flex flex-col items-center gap-4">
                <div className="relative group w-full flex justify-center">
                  <canvas 
                    ref={canvasRef} 
                    onMouseDown={handleCanvasMouseDown}
                    onMouseMove={handleCanvasMouseMove}
                    onMouseUp={handleCanvasMouseUp}
                    onTouchStart={handleCanvasMouseDown}
                    onTouchMove={handleCanvasMouseMove}
                    onTouchEnd={handleCanvasMouseUp}
                    className="max-w-full h-auto object-contain bg-checkboard border border-black/10 cursor-crosshair touch-none"
                    style={{ backgroundImage: 'linear-gradient(45deg, #eee 25%, transparent 25%, transparent 75%, #eee 75%, #eee), linear-gradient(45deg, #eee 25%, transparent 25%, transparent 75%, #eee 75%, #eee)', backgroundPosition: '0 0, 10px 10px', backgroundSize: '20px 20px' }}
                  />
                  
                  {/* Floating Indicators */}
                  <div className="absolute top-4 left-4 flex gap-2">
                    <div className="bg-black/80 text-[#00FF00] px-2 py-1 text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 backdrop-blur-sm">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#00FF00] animate-pulse" />
                      Live Preview
                    </div>
                    {isComparing && (
                      <div className="bg-red-600 text-white px-2 py-1 text-[10px] font-black uppercase tracking-widest backdrop-blur-sm">
                        Original View
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex gap-2 w-full">
                  <button
                    onMouseDown={() => setIsComparing(true)}
                    onMouseUp={() => setIsComparing(false)}
                    onMouseLeave={() => setIsComparing(false)}
                    onTouchStart={() => setIsComparing(true)}
                    onTouchEnd={() => setIsComparing(false)}
                    className="flex-1 bg-white border border-black p-2 text-[10px] uppercase font-black tracking-[0.2em] hover:bg-gray-50 transition-colors active:bg-gray-100 flex items-center justify-center gap-2"
                    title="Hold to see the original uploaded image without filters or text"
                  >
                    Hold to Compare with Original
                  </button>
                </div>
              </div>
            )}
          </div>

          {!image && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h3 className="uppercase text-xs font-bold tracking-widest text-gray-500 whitespace-nowrap">Trending Templates</h3>
                <div className="relative flex-1 max-w-[200px]">
                  <input 
                    type="text"
                    placeholder="Search templates..."
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    className="w-full bg-white border border-black p-2 text-[10px] uppercase font-bold focus:shadow-[2px_2px_0px_rgba(0,0,0,1)] transition-all outline-none"
                    title="Search for specific meme templates by name"
                  />
                  {templateSearch && (
                    <button 
                      onClick={() => setTemplateSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black"
                      title="Clear search"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {MEME_TEMPLATES.filter(t => t.name.toLowerCase().includes(templateSearch.toLowerCase())).map((tmpl) => (
                  <button
                    key={tmpl.id}
                    onClick={() => selectTemplate(tmpl.url)}
                    className="group relative aspect-square border border-black overflow-hidden hover:shadow-[4px_4px_0px_rgba(0,0,0,1)] transition-all"
                  >
                    <img src={tmpl.url} alt={tmpl.name} className="w-full h-full object-cover transition-transform group-hover:scale-110" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="text-white text-[10px] uppercase tracking-tighter px-2 text-center">{tmpl.name}</span>
                    </div>
                  </button>
                ))}
                
                {MEME_TEMPLATES.filter(t => t.name.toLowerCase().includes(templateSearch.toLowerCase())).length === 0 && (
                  <div className="col-span-3 py-12 text-center border border-dashed border-gray-300">
                     <p className="text-xs text-gray-500 italic">No templates found for "{templateSearch}"</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Right Column: Controls */}
        <section className="space-y-8">
          <div className="bg-white border-2 border-black shadow-[8px_8px_0px_rgba(0,0,0,1)] p-6 space-y-6">
            <div className="space-y-4">
              <div className="flex gap-2 p-1 bg-gray-100 rounded-lg border border-black/10">
                <button 
                  onClick={() => setActiveInput('top')}
                  className={`flex-1 py-2 px-3 rounded-md text-xs font-bold uppercase tracking-widest transition-all ${activeInput === 'top' ? 'bg-white shadow-sm text-black border border-black/20' : 'text-gray-500 hover:text-black'}`}
                  title="Switch to editing the top text caption"
                >
                  <TypeIcon className="w-4 h-4 inline mr-2" />
                  Top Text
                </button>
                <button 
                  onClick={() => setActiveInput('bottom')}
                  className={`flex-1 py-2 px-3 rounded-md text-xs font-bold uppercase tracking-widest transition-all ${activeInput === 'bottom' ? 'bg-white shadow-sm text-black border border-black/20' : 'text-gray-500 hover:text-black'}`}
                  title="Switch to editing the bottom text caption"
                >
                  <TypeIcon className="w-4 h-4 inline mr-2" />
                  Bottom Text
                </button>
              </div>

              <div className="relative group">
                <textarea
                  value={activeInput === 'top' ? topText : bottomText}
                  onChange={(e) => activeInput === 'top' ? setTopText(e.target.value) : setBottomText(e.target.value)}
                  placeholder={`Write your ${activeInput} caption...`}
                  className="w-full h-24 p-4 text-lg border-2 border-black resize-none focus:outline-none focus:ring-2 ring-black/5 placeholder:text-gray-300"
                  title={`Enter text for the ${activeInput} part of the meme`}
                />
                {(activeInput === 'top' ? topText : bottomText) && (
                  <button 
                    onClick={() => activeInput === 'top' ? setTopText('') : setBottomText('')}
                    className="absolute right-3 top-3 p-1 hover:bg-gray-100 rounded"
                    title="Clear current text"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Customization Controls */}
            <div className="space-y-4 border-b border-black/5 pb-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase font-black tracking-widest text-gray-400">Outline Color</label>
                    <div className="flex items-center gap-2">
                      <input 
                        type="color" 
                        value={outlineColor}
                        onChange={(e) => setOutlineColor(e.target.value)}
                        className="w-10 h-10 border-2 border-black cursor-pointer p-0 bg-transparent"
                        title="Pick a color for the text outline"
                      />
                      <span className="text-xs font-mono uppercase">{outlineColor}</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase font-black tracking-widest text-gray-400">Thickness ({outlineThickness})</label>
                    <input 
                      type="range" 
                      min="0" 
                      max="10" 
                      step="0.5"
                      value={outlineThickness}
                      onChange={(e) => setOutlineThickness(parseFloat(e.target.value))}
                      className="w-full accent-black h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer mt-4"
                      title="Adjust the thickness of the text outline"
                    />
                  </div>
                </div>

                {/* Outline Style */}
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black tracking-widest text-gray-400">Outline Style</label>
                  <div className="flex gap-2">
                    {OUTLINE_STYLES.map((style) => (
                      <button
                        key={style.value}
                        onClick={() => setOutlineStyle(style.value)}
                        className={`flex-1 py-2 text-[10px] font-bold border-2 border-black uppercase transition-all ${outlineStyle === style.value ? 'bg-black text-white' : 'bg-white text-black hover:bg-gray-100'}`}
                        title={`Style text outline as ${style.name}`}
                      >
                        {style.name}
                      </button>
                    ))}
                  </div>
                </div>
              
              <div className="space-y-4 shadow-sm p-4 bg-gray-50 border border-black/5 rounded-lg">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase font-black tracking-widest text-gray-400">Font Family</label>
                    <select 
                      value={fontFamily}
                      onChange={(e) => setFontFamily(e.target.value)}
                      className="w-full bg-white border-2 border-black p-2 text-sm font-bold focus:shadow-[2px_2px_0px_rgba(0,0,0,1)] transition-all cursor-pointer outline-none"
                      title="Choose a font style for the captions"
                    >
                      {FONT_FAMILIES.map(ff => (
                        <option key={ff.value} value={ff.value} style={{ fontFamily: ff.value }}>
                          {ff.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase font-black tracking-widest text-gray-400">Font Size ({fontSizeMultiplier.toFixed(1)}x)</label>
                    <input 
                      type="range" 
                      min="0.5" 
                      max="2.5" 
                      step="0.1"
                      value={fontSizeMultiplier}
                      onChange={(e) => setFontSizeMultiplier(parseFloat(e.target.value))}
                      className="w-full accent-black h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer mt-4"
                      title="Adjust the base size of the captions"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-black/5">
                  <label className="text-[10px] uppercase font-black tracking-widest text-gray-400">Text Alignment</label>
                  <div className="flex gap-2">
                    {[
                      { value: 'left', icon: AlignLeft, label: 'Left' },
                      { value: 'center', icon: AlignCenter, label: 'Center' },
                      { value: 'right', icon: AlignRight, label: 'Right' },
                    ].map((align) => {
                      const Icon = align.icon;
                      return (
                        <button
                          key={align.value}
                          onClick={() => setTextAlign(align.value as any)}
                          className={`flex-1 py-2 flex items-center justify-center border-2 border-black transition-all ${textAlign === align.value ? 'bg-black text-white' : 'bg-white text-black hover:bg-gray-100'}`}
                          title={`Align text to the ${align.label}`}
                        >
                          <Icon className="w-4 h-4" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-black/5">
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase font-black tracking-widest text-gray-400">Caption Bg</label>
                    <div className="flex items-center gap-2">
                      <input 
                        type="color" 
                        value={textBgColor}
                        onChange={(e) => setTextBgColor(e.target.value)}
                        className="w-10 h-10 border border-black cursor-pointer p-0 bg-transparent"
                        title="Pick a background color for caption text"
                      />
                      <span className="text-[10px] font-mono uppercase">{textBgColor}</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase font-black tracking-widest text-gray-400">Bg Opacity ({Math.round(textBgOpacity * 100)}%)</label>
                    <input 
                      type="range" 
                      min="0" 
                      max="1" 
                      step="0.05"
                      value={textBgOpacity}
                      onChange={(e) => setTextBgOpacity(parseFloat(e.target.value))}
                      className="w-full accent-black h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer mt-4"
                      title="Adjust transparency of the caption background"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-black/5">
                  <label className="text-[10px] uppercase font-black tracking-widest text-gray-400">Image Filter</label>
                  <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                    {IMAGE_FILTERS.map((f) => (
                      <button
                        key={f.name}
                        onClick={() => setActiveFilter(f.value)}
                        className={`px-3 py-1 text-[10px] font-bold border rounded uppercase transition-all flex-shrink-0 ${activeFilter === f.value ? 'bg-black text-white border-black' : 'bg-white text-gray-500 border-gray-200 hover:border-black hover:text-black'}`}
                        title={`Apply the ${f.name} filter to the image`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-gray-50 border border-black/5 rounded-lg">
                <div className="space-y-0.5">
                  <span className="text-[10px] uppercase font-black tracking-widest text-gray-400">Add Watermark</span>
                  <p className="text-[10px] text-gray-500 italic">Include "Oh My Meme!" signature</p>
                </div>
                <button
                  onClick={() => setShowWatermark(!showWatermark)}
                  className={`w-12 h-6 rounded-full border border-black transition-colors relative ${showWatermark ? 'bg-[#00FF00]' : 'bg-gray-200'}`}
                  title={showWatermark ? "Turn off 'Oh My Meme!' watermark" : "Turn on 'Oh My Meme!' watermark"}
                >
                  <motion.div
                    animate={{ x: showWatermark ? 24 : 2 }}
                    className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-white border border-black rounded-full"
                  />
                </button>
              </div>

              {/* Sticker Selector */}
              <div className="space-y-4 p-4 bg-gray-50 border border-black/5 rounded-lg">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] uppercase font-black tracking-widest text-gray-400 flex items-center gap-2">
                    <Smile className="w-3 h-3" />
                   Stickers
                  </label>
                  {stickers.length > 0 && (
                    <button 
                      onClick={() => setStickers([])}
                      className="text-[10px] uppercase font-bold text-red-500 hover:underline"
                      title="Remove all stickers from the meme"
                    >
                      Clear All
                    </button>
                  )}
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {STICKER_LIBRARY.map(stk => (
                    <button
                      key={stk.id}
                      onClick={() => addSticker(stk)}
                      className="w-10 h-10 flex-shrink-0 bg-white border border-black hover:bg-gray-100 flex items-center justify-center text-xl transition-all hover:scale-110 active:scale-90"
                      title={`Add ${stk.id} emoji sticker`}
                    >
                      {stk.value}
                    </button>
                  ))}
                </div>

                {selectedStickerId && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="pt-4 border-t border-black/5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-tight">Modify Selected</span>
                      <button onClick={() => setSelectedStickerId(null)} className="text-[10px] text-gray-400 hover:text-black" title="Deselect this sticker to stop editing it">Deselect</button>
                    </div>
                    {stickers.find(s => s.id === selectedStickerId) && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="text-[8px] uppercase font-black text-gray-400">Position X</label>
                            <input 
                              type="range" min="0" max="100" value={stickers.find(s => s.id === selectedStickerId)?.x} 
                              onChange={(e) => updateSticker(selectedStickerId, { x: parseInt(e.target.value) })}
                              className="w-full accent-black h-1"
                              title="Move sticker horizontally"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[8px] uppercase font-black text-gray-400">Position Y</label>
                            <input 
                              type="range" min="0" max="100" value={stickers.find(s => s.id === selectedStickerId)?.y} 
                              onChange={(e) => updateSticker(selectedStickerId, { y: parseInt(e.target.value) })}
                              className="w-full accent-black h-1"
                              title="Move sticker vertically"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4 items-end">
                          <div className="space-y-1">
                            <label className="text-[8px] uppercase font-black text-gray-400">Size</label>
                            <input 
                              type="range" min="5" max="50" value={stickers.find(s => s.id === selectedStickerId)?.size} 
                              onChange={(e) => updateSticker(selectedStickerId, { size: parseInt(e.target.value) })}
                              className="w-full accent-black h-1"
                              title="Change sticker size"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[8px] uppercase font-black text-gray-400">Rotation ({Math.round(stickers.find(s => s.id === selectedStickerId)?.rotation || 0)}°)</label>
                            <input 
                              type="range" min="0" max="360" value={stickers.find(s => s.id === selectedStickerId)?.rotation || 0} 
                              onChange={(e) => updateSticker(selectedStickerId, { rotation: parseInt(e.target.value) })}
                              className="w-full accent-black h-1"
                              title="Rotate the sticker"
                            />
                          </div>
                        </div>
                        <button 
                          onClick={() => removeSticker(selectedStickerId)}
                          className="w-full bg-red-50 text-red-500 p-2 border border-red-200 hover:bg-red-500 hover:text-white transition-colors flex items-center justify-center gap-2 mt-2"
                          title="Delete this sticker"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Delete Sticker</span>
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button
                disabled={!image || isLoading}
                onClick={generateMagicCaptions}
                className="w-full group bg-black text-white p-4 font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#00FF00] hover:text-black transition-all active:scale-[0.98]"
                title="Use AI to generate funny caption ideas for your meme"
              >
                {isLoading ? (
                  <RefreshCcw className="w-5 h-5 animate-spin" />
                ) : (
                  <Sparkles className="w-5 h-5 group-hover:animate-pulse" />
                )}
                Magic Suggestion
              </button>
              
              <button
                disabled={!image}
                onClick={downloadMeme}
                className="w-full bg-white border-2 border-black p-4 font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-3 hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[4px_4px_0px_rgba(0,0,0,1)] active:translate-x-0 active:translate-y-0 active:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                title="Download the finished meme to your device"
              >
                <Download className="w-5 h-5" />
                Download Meme
              </button>

              {image && (
                <div className="pt-4 space-y-4">
                  <div className="flex items-center gap-2">
                    <div className="h-[1px] flex-1 bg-black/10" />
                    <span className="text-[10px] uppercase font-black tracking-widest text-gray-400">Share via</span>
                    <div className="h-[1px] flex-1 bg-black/10" />
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    <button 
                      onClick={() => shareMeme('twitter')}
                      className="p-3 border border-black hover:bg-[#1DA1F2] hover:text-white transition-colors flex justify-center"
                      title="Share on Twitter"
                    >
                      <Twitter className="w-5 h-5" />
                    </button>
                    <button 
                      onClick={() => shareMeme('facebook')}
                      className="p-3 border border-black hover:bg-[#4267B2] hover:text-white transition-colors flex justify-center"
                      title="Share on Facebook"
                    >
                      <Facebook className="w-5 h-5" />
                    </button>
                    <button 
                      onClick={() => shareMeme('instagram')}
                      className="p-3 border border-black hover:bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] hover:text-white transition-colors flex justify-center"
                      title="Share on Instagram"
                    >
                      <Instagram className="w-5 h-5" />
                    </button>
                    <button 
                      onClick={() => shareMeme()}
                      className="p-3 border border-black hover:bg-black hover:text-white transition-colors flex justify-center"
                      title="More options"
                    >
                      <Share2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>


          {/* AI Suggestions List */}
          <AnimatePresence>
            {(suggestions.length > 0 || isLoading) && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-4"
              >
                <h3 className="flex items-center gap-2 uppercase text-xs font-black tracking-[0.3em] text-gray-400">
                  <Sparkles className="w-4 h-4 text-yellow-500" />
                  AI Brainstorming
                </h3>
                <div className="space-y-2">
                  {isLoading ? (
                    Array(5).fill(0).map((_, i) => (
                      <div key={i} className="h-14 bg-gray-200 animate-pulse border border-black/5" />
                    ))
                  ) : (
                    suggestions.map((suggestion, idx) => (
                      <motion.button
                        key={idx}
                        whileHover={{ x: 10 }}
                        onClick={() => applyCaption(suggestion)}
                        className="w-full text-left p-4 bg-white border border-black hover:bg-black hover:text-white transition-all flex items-center justify-between group"
                        title="Click to apply this AI suggestion to your meme"
                      >
                        <span className="text-sm font-medium leading-tight">{suggestion}</span>
                        <Check className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </motion.button>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </main>

      {/* Floating Info */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 flex gap-4 pointer-events-none">
         <div className="bg-black text-white px-4 py-2 text-[10px] uppercase tracking-widest border-2 border-[#00FF00]">
           Powered by Gemini Pro Vision
         </div>
      </div>
    </div>
  );
}
