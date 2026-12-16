"use client";

import { useState } from "react";
import Image from "next/image";
import { AgencyLayout } from "@/components/layouts/AgencyLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PlayCircle, ArrowRight, Play } from "lucide-react";
import Script from "next/script";

import { GUIDES, VideoGuide } from "@/lib/guides";

export default function HowItWorksPage() {
  const [selectedGuide, setSelectedGuide] = useState<VideoGuide | null>(null);

  const scrollToFirst = () => {
    document.getElementById("step-1")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <AgencyLayout activeItem="how-it-works">
      <div className="max-w-5xl mx-auto py-8 px-4">
        {/* Header Section */}
        <div className="mb-16">
          <p className="text-blue-600 font-semibold tracking-wide text-sm uppercase mb-3">
            Guided Masterclass
          </p>
          <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 mb-6 tracking-tight">
            Complete Step-by-Step Walkthrough
          </h1>
          <p className="text-lg text-slate-600 max-w-2xl mb-8 leading-relaxed">
            Follow this roadmap to fully configure your agency environment. From
            the first login to a fully whitelabeled experience for your clients.
          </p>
          <Button 
            onClick={scrollToFirst}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-6 rounded-lg font-semibold text-base shadow-lg shadow-blue-200"
          >
            <PlayCircle className="w-5 h-5 mr-2" />
            Watch Overview
          </Button>
        </div>

        {/* Timeline Section */}
        <div className="relative">
          {/* Vertical Line */}
          <div className="absolute left-[19px] top-4 bottom-0 w-0.5 bg-slate-200 hidden md:block"></div>

          <div className="space-y-16">
            {GUIDES.map((guide, index) => {
              const stepNumber = index + 1;

              return (
                <div key={index} id={`step-${stepNumber}`} className="relative md:pl-16 group">
                  {/* Number Circle */}
                  <div className="absolute left-0 top-1 w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-md z-10 hidden md:flex transition-transform duration-300 group-hover:scale-110">
                    {stepNumber}
                  </div>

                  {/* Mobile Number Badge (visible only on mobile) */}
                  <div className="md:hidden flex items-center gap-3 mb-4">
                     <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-md">
                        {stepNumber}
                     </div>
                     <span className="font-bold text-slate-400 text-sm tracking-widest uppercase">Step {stepNumber}</span>
                  </div>

                  {/* Content */}
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900 mb-2">
                      {guide.title}
                    </h2>
                    <p className="text-slate-600 mb-6 max-w-2xl text-lg">
                      In this step, we will cover the essentials of {guide.title.toLowerCase()}.
                    </p>

                    <div className="bg-white rounded-2xl border border-slate-200 p-2 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
                      <div className="flex flex-col lg:flex-row gap-6">
                        {/* Text Content */}
                        <div className="flex-1 p-6 flex flex-col justify-center">
                          <div className="flex gap-2 mb-4">
                            {guide.duration && (
                              <Badge variant="secondary" className="bg-blue-50 text-blue-700 hover:bg-blue-100 uppercase tracking-wider text-xs font-bold px-2 py-1">
                                {guide.duration} MINS
                              </Badge>
                            )}
                            {guide.difficulty && (
                               <Badge variant="secondary" className="bg-green-50 text-green-700 hover:bg-green-100 uppercase tracking-wider text-xs font-bold px-2 py-1">
                                 {guide.difficulty}
                               </Badge>
                            )}
                          </div>
                          
                          <h3 className="text-xl font-bold text-gray-900 mb-3">
                            {guide.title}
                          </h3>
                          <p className="text-slate-500 mb-6 leading-relaxed">
                            {guide.description}
                          </p>
                          
                          <div className="mt-auto">
                            <span 
                              onClick={() => setSelectedGuide(guide)}
                              className="inline-flex items-center text-blue-600 font-semibold text-sm cursor-pointer hover:underline group/link"
                            >
                              Start Watching
                              <ArrowRight className="w-4 h-4 ml-1 transition-transform group-hover/link:translate-x-1" />
                            </span>
                          </div>
                        </div>

                        {/* Video Thumbnail */}
                        <div 
                          className="lg:w-[480px] w-full bg-black rounded-xl overflow-hidden shadow-inner relative aspect-video shrink-0 cursor-pointer group/thumbnail"
                          onClick={() => setSelectedGuide(guide)}
                        >
                          {guide.thumbnail ? (
                            <Image 
                              src={guide.thumbnail} 
                              alt={guide.title} 
                              fill 
                              className="object-cover transition-transform duration-700 group-hover/thumbnail:scale-105"
                            />
                          ) : (
                            <div className="w-full h-full bg-slate-900 flex items-center justify-center">
                              <span className="text-slate-500 font-medium">No Thumbnail</span>
                            </div>
                          )}
                          
                          {/* Overlay */}
                          <div className="absolute inset-0 bg-black/20 group-hover/thumbnail:bg-black/40 transition-colors flex items-center justify-center">
                            <div className="w-16 h-16 bg-white/90 rounded-full flex items-center justify-center pl-1 shadow-xl transform scale-95 transition-all duration-300 group-hover/thumbnail:scale-110 group-hover/thumbnail:bg-white text-blue-600">
                              <Play className="w-8 h-8 fill-current" />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <Dialog open={!!selectedGuide} onOpenChange={(open) => !open && setSelectedGuide(null)}>
          <DialogContent className="max-w-5xl p-0 overflow-hidden bg-black border-none">
            <DialogHeader className="sr-only">
              <DialogTitle>{selectedGuide?.title}</DialogTitle>
            </DialogHeader>
            <div className="aspect-video w-full">
              {selectedGuide && (
                <iframe
                  src={selectedGuide.url}
                  allow="autoplay; fullscreen; picture-in-picture; clipboard-write"
                  className="w-full h-full"
                  title={selectedGuide.title}
                />
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <Script src="https://player.vimeo.com/api/player.js" strategy="lazyOnload" />
    </AgencyLayout>
  );
}
