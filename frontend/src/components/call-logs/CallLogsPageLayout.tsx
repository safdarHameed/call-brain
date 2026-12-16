"use client";

import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import * as XLSX from 'xlsx';
import {
  Bot,
  Search,
  Loader2,
  PhoneCall,
  PhoneOff,
  Clock,
  Calendar,
  User,
  Eye,
  Copy,
  Volume2,
  ArrowLeft,
  ArrowRight,
  Link,
  Trash2,
  ChevronUp,
  ChevronDown,
  MessageSquare,
  Code,
  Download,
} from "lucide-react";
import { useAgents } from "@/hooks/api/useAgents";
import { useCallLogs } from "@/hooks/api/useCallLogs";
import { Agent } from "@/types/agents";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import WaveSurfer from "wavesurfer.js";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";

// Helper function to format duration from seconds to minutes/seconds
function formatDuration(seconds: number | null): string {
  if (!seconds || seconds === 0) return "N/A";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`;
  }
  return `${remainingSeconds}s`;
}

export function CallLogsPageLayout() {
  const {
    data: agentsData,
    isLoading: agentsLoading,
    error: agentsError,
  } = useAgents();
  const agents = agentsData?.data?.agents || [];

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const pageSize = 50; // Number of items per page

  const exportToExcel = () => {
  // Find the selected agent's name
  const selectedAgent = agents.find(agent => agent.id === selectedAgentId);
  const agentName = selectedAgent ? selectedAgent.name : 'Unknown';

  // Prepare the data for Excel
  const excelData = callLogs.map(log => ({
    'Call ID': log.callId,
    'Call Direction': log.callDirection || 'N/A',
    'Assistant Phone Number': log.assistantPhoneNumber || 'N/A',
    'Customer Phone Number': log.customerPhoneNumber || 'N/A',
    'Ended Reason': log.endedReason,
    'Success Evaluation': log.successEvaluation === 'true' ? 'Success' : 
                        log.successEvaluation === 'false' ? 'Fail' : 'N/A',
    'Start Time': log.startTime ? new Date(log.startTime).toLocaleString() : 'N/A',
    'Duration': formatDuration(log.duration),
    'Cost': typeof log.cost === 'number' ? `$${log.cost.toFixed(2)}` : 'N/A'
  }));

  // Create a worksheet
  const worksheet = XLSX.utils.json_to_sheet(excelData);

  // Create a workbook
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Call Logs');

  // Generate the Excel file and trigger download
  const fileName = `Call logs of assistant ${agentName}.xlsx`;
  XLSX.writeFile(workbook, fileName);
};
  // Filter agents based on search query
  const filteredAgents = agents.filter(
    (agent: Agent) =>
      agent.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agent.model.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Auto-select first agent if none selected and agents exist
  useEffect(() => {
    if (!selectedAgentId && filteredAgents.length > 0) {
      setSelectedAgentId(filteredAgents[0].id);
    }
  }, [filteredAgents, selectedAgentId]);

  // Reset to first page when agent changes
  useEffect(() => {
    setPage(0);
  }, [selectedAgentId]);

  // Fetch call logs for selected agent with pagination
  const {
    data: callLogsData,
    isLoading: callListLoading,
    error: callListError,
  } = useCallLogs({
    assistantId: selectedAgentId || undefined,
    limit: pageSize,
    offset: page * pageSize,
  });
  const callLogs = callLogsData?.data?.callLogs || [];
  const pagination = callLogsData?.data?.pagination;
  const totalPages = pagination
    ? Math.ceil(pagination.total / pageSize)
    : 0;

  // Add state for selected call log and side panel open
  const [selectedCall, setSelectedCall] = useState(null);
  const [sidePanelOpen, setSidePanelOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("transcript");

  // Add ref for waveform container and wavesurfer instance
  const waveformRef = useRef(null);
  const wavesurferRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  const [playbackRate, setPlaybackRate] = useState(1);
  const speedOptions = [0.5, 1, 1.5, 2, 4];

  const [audioType, setAudioType] = useState("mono");

  // Map audio type to label and field
  const audioOptions = [
    { key: "mono", label: "Mono Recording" },
    { key: "stereo", label: "Stereo Recording" },
    { key: "assistant", label: "Assistant Audio Recording" },
    { key: "customer", label: "Customer Audio Recording" },
  ];

  // Get the current audio URL
  const getAudioUrl = () => {
    if (!selectedCall || !selectedCall.recording) return null;
    return selectedCall.recording[audioType] || null;
  };

  // Setup and cleanup wavesurfer when selectedCall changes
  useEffect(() => {
    if (selectedCall && getAudioUrl() && waveformRef.current) {
      if (wavesurferRef.current) {
        wavesurferRef.current.destroy();
      }
      wavesurferRef.current = WaveSurfer.create({
        container: waveformRef.current,
        waveColor: "#7c3aed",
        progressColor: "#a21caf",
        height: 64,
        barWidth: 2,
        responsive: true,
        cursorColor: "#a21caf",
        backend: "mediaelement",
      });
      wavesurferRef.current.load(getAudioUrl());
      wavesurferRef.current.on("ready", () => {
        setDuration(wavesurferRef.current.getDuration());
      });
      wavesurferRef.current.on("audioprocess", () => {
        setCurrentTime(wavesurferRef.current.getCurrentTime());
      });
      wavesurferRef.current.on("finish", () => {
        setIsPlaying(false);
        setCurrentTime(0);
      });
    }
    return () => {
      if (wavesurferRef.current) {
        wavesurferRef.current.destroy();
        wavesurferRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCall, audioType]);

  // Play/pause handler
  const handlePlayPause = () => {
    if (wavesurferRef.current) {
      wavesurferRef.current.playPause();
      setIsPlaying(wavesurferRef.current.isPlaying());
    }
  };

  // Update playback rate when changed
  useEffect(() => {
    if (wavesurferRef.current) {
      wavesurferRef.current.setPlaybackRate(playbackRate);
    }
  }, [playbackRate, sidePanelOpen]);

  // Find index of selected call in callLogs
  const selectedIndex = callLogs.findIndex(
    (log) => log.callId === selectedCall?.callId
  );

  // Navigation handlers
  const handlePrevLog = () => {
    if (selectedIndex > 0) {
      setSelectedCall(callLogs[selectedIndex - 1]);
      setAudioType("mono");
    }
  };
  const handleNextLog = () => {
    if (selectedIndex < callLogs.length - 1) {
      setSelectedCall(callLogs[selectedIndex + 1]);
      setAudioType("mono");
    }
  };
  const handleCopyCallId = () => {
    if (selectedCall) navigator.clipboard.writeText(selectedCall.callId);
  };
  const handleCopyLink = () => {
    if (selectedCall)
      navigator.clipboard.writeText(
        window.location.href + "#" + selectedCall.callId
      );
  };
  const handleDelete = () => {
    // Implement delete logic or callback here
    alert("Delete not implemented");
  };

  return (
    <div className="flex h-full bg-gradient-to-br from-primary-50 via-white to-primary-50/30">
      {/* Sidebar - Agents List */}
      <div className="w-80 border-r border-gray-200 flex flex-col bg-white">
        {/* Header */}
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Voice Agents
            </h2>
          </div>
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search agents..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
        {/* Agents List */}
        <div className="flex-1 overflow-y-auto">
          {agentsLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
              <span className="ml-2 text-gray-600">Loading agents...</span>
            </div>
          ) : agentsError ? (
            <div className="p-6 text-center text-red-500">
              Failed to load agents
            </div>
          ) : filteredAgents.length === 0 ? (
            <div className="p-6 text-center text-gray-600">No agents found</div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {filteredAgents.map((agent: Agent) => (
                <li
                  key={agent.id}
                  className={`flex items-center gap-3 px-6 py-4 cursor-pointer hover:bg-primary-50 transition-colors ${
                    selectedAgentId === agent.id ? "bg-primary-100/60" : ""
                  }`}
                  onClick={() => setSelectedAgentId(agent.id)}
                >
                  <Bot className="h-5 w-5 text-primary-500" />
                  <div className="flex-1">
                    <div className="font-medium text-gray-900">
                      {agent.name}
                    </div>
                    <div className="text-xs text-gray-500">
                      {agent.modelProvider || "openai"}/{agent.model}
                    </div>
                  </div>
                  {selectedAgentId === agent.id && (
                    <Badge variant="secondary">Selected</Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {/* Main Content - Call Logs */}
      <div className="flex-1 p-8 overflow-y-auto">
        {!selectedAgentId ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500">
            <Bot className="h-12 w-12 mb-4" />
            <div className="text-lg">Select an agent to view call logs</div>
          </div>
        ) : callListLoading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
            <span className="ml-2 text-gray-600">Loading call logs...</span>
          </div>
        ) : callListError ? (
          <div className="flex flex-col items-center justify-center h-full text-red-500">
            <Clock className="h-12 w-12 mb-4" />
            <div className="text-lg">Failed to load call logs</div>
          </div>
        ) : callLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500">
            <Clock className="h-12 w-12 mb-4" />
            <div className="text-lg">No call logs found for this agent</div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between mb-4">
              <h1 className="text-2xl font-bold text-gray-900">Call Logs</h1>
              <Button variant="outline" onClick={exportToExcel}>Export Logs</Button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                      Call ID
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                      Direction
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                      Assistant Phone Number
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                      Customer Phone Number
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                      Ended Reason
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                      Success Evaluation
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                      Start Time
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                      Duration
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                      Cost
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {callLogs.map((log) => (
                    <tr
                      key={log.callId}
                      className="hover:bg-primary-50 transition-colors cursor-pointer"
                      onClick={() => {
                        setSelectedCall(log);
                        setSidePanelOpen(true);
                      }}
                    >
                      <td className="px-4 py-3 flex items-center gap-2">
                        <span className="font-mono text-xs bg-gray-100 rounded px-2 py-1">
                          {log.callId.slice(0, 10)}...
                        </span>
                        <button
                          className="text-gray-400 hover:text-primary-600"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard.writeText(log.callId);
                          }}
                          title="Copy Call ID"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {log.callDirection ? (
                          <Badge
                            variant={
                              log.callDirection === "Inbound"
                                ? "default"
                                : log.callDirection === "Outbound"
                                ? "secondary"
                                : "outline"
                            }
                            className={
                              log.callDirection === "Inbound"
                                ? "bg-green-100 text-green-800"
                                : log.callDirection === "Outbound"
                                ? "bg-blue-100 text-blue-800"
                                : ""
                            }
                          >
                            {log.callDirection}
                          </Badge>
                        ) : (
                          <span className="text-gray-400 italic">N/A</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500">
                        {log.assistantPhoneNumber || (
                          <span className="italic text-gray-400">N/A</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500">
                        {log.customerPhoneNumber || (
                          <span className="italic text-gray-400">N/A</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2 py-1 rounded text-xs font-semibold ${
                            log.endedReason === "Customer Ended Call"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {log.endedReason}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {log.successEvaluation === "true" ? (
                          <span className="inline-block px-2 py-1 rounded text-xs font-semibold bg-emerald-100 text-emerald-700">
                            Success
                          </span>
                        ) : log.successEvaluation === "false" ? (
                          <span className="inline-block px-2 py-1 rounded text-xs font-semibold bg-rose-100 text-rose-700">
                            Fail
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-1 rounded text-xs font-semibold bg-gray-100 text-gray-400">
                            N/A
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-700">
                        {log.startTime ? (
                          new Date(log.startTime).toLocaleString()
                        ) : (
                          <span className="italic text-gray-400">N/A</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-700">
                        {formatDuration(log.duration)}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-700">
                        {typeof log.cost === "number" ? (
                          `$${log.cost.toFixed(2)}`
                        ) : (
                          <span className="italic text-gray-400">N/A</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Pagination Controls */}
            {pagination && pagination.total > 0 && (
              <div className="flex items-center justify-between mt-6 px-4">
                <div className="text-sm text-gray-700">
                  Showing {page * pageSize + 1} to{" "}
                  {Math.min((page + 1) * pageSize, pagination.total)} of{" "}
                  {pagination.total} call logs
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(0)}
                    disabled={page === 0}
                  >
                    First
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    disabled={page === 0}
                  >
                    <ArrowLeft className="h-4 w-4 mr-1" />
                    Previous
                  </Button>
                  <div className="text-sm text-gray-700 px-3">
                    Page {page + 1} of {totalPages}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={!pagination.hasMore}
                  >
                    Next
                    <ArrowRight className="h-4 w-4 ml-1" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(totalPages - 1)}
                    disabled={!pagination.hasMore}
                  >
                    Last
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Side Panel for call log details */}
      {sidePanelOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40 bg-black/10 backdrop-blur-sm transition-opacity"
            onClick={() => {
              if (wavesurferRef.current) wavesurferRef.current.pause();
              setSidePanelOpen(false);
            }}
          />
          {/* Side Panel */}
          <div className="fixed top-0 right-0 h-full w-full max-w-2xl z-50 bg-white shadow-2xl flex flex-col transition-transform duration-300 border-l border-gray-200 rounded-l-2xl overflow-hidden">
            {/* Fixed Header */}
            <div className="sticky top-0 z-10 bg-gray-50 border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg">Call Log Details</span>
                <button
                  onClick={handlePrevLog}
                  disabled={selectedIndex <= 0}
                  className={`ml-4 w-8 h-8 flex items-center justify-center rounded-lg ${
                    selectedIndex <= 0
                      ? "bg-gray-100 text-gray-300"
                      : "bg-gray-100 text-gray-600 hover:bg-primary-100 hover:text-primary-700"
                  } transition`}
                  title="Previous"
                >
                  <ChevronUp className="w-5 h-5" />
                </button>
                <button
                  onClick={handleNextLog}
                  disabled={selectedIndex >= callLogs.length - 1}
                  className={`ml-1 w-8 h-8 flex items-center justify-center rounded-lg ${
                    selectedIndex >= callLogs.length - 1
                      ? "bg-gray-100 text-gray-300"
                      : "bg-gray-100 text-gray-600 hover:bg-primary-100 hover:text-primary-700"
                  } transition`}
                  title="Next"
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
                {selectedCall && (
                  <span className="ml-4 font-mono text-xs bg-gray-100 rounded px-2 py-1 flex items-center gap-1">
                    {selectedCall.callId.slice(0, 8)}...
                    {selectedCall.callId.slice(-4)}
                    <button
                      onClick={handleCopyCallId}
                      className="ml-1 text-gray-400 hover:text-primary-600"
                      title="Copy Call ID"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyLink}
                  className="p-1 rounded text-gray-400 hover:text-primary-600"
                  title="Copy Link"
                >
                  <Link className="w-5 h-5" />
                </button>
                <button
                  className="text-gray-400 hover:text-primary-600 text-2xl font-bold ml-2"
                  onClick={() => {
                    if (wavesurferRef.current) wavesurferRef.current.pause();
                    setSidePanelOpen(false);
                  }}
                  aria-label="Close"
                >
                  ×
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {selectedCall && (
                <>
                  {/* Recording */}
                  <div>
                    <div className="font-semibold mb-2">Recording</div>
                    {getAudioUrl() ? (
                      <div className="bg-gray-100 rounded p-4">
                        <div className="flex items-center justify-between mb-2">
                          <div />
                          <div className="flex items-center gap-2">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button className="flex items-center gap-2 px-3 py-1 bg-gray-200 rounded hover:bg-gray-300 text-xs font-medium">
                                  <Volume2 className="w-4 h-4" />
                                  Audio
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="w-56 mt-2"
                              >
                                {audioOptions
                                  .filter(
                                    (opt) => selectedCall.recording[opt.key]
                                  )
                                  .map((opt) => (
                                    <DropdownMenuItem
                                      key={opt.key}
                                      onClick={() => setAudioType(opt.key)}
                                      className={
                                        audioType === opt.key
                                          ? "font-bold text-primary-700"
                                          : ""
                                      }
                                    >
                                      <Volume2 className="w-4 h-4 mr-2" />
                                      {opt.label}
                                    </DropdownMenuItem>
                                  ))}
                              </DropdownMenuContent>
                            </DropdownMenu>
                            <button
                              className="flex items-center gap-2 px-3 py-1 bg-gray-200 rounded hover:bg-gray-300 text-xs font-medium"
                              onClick={() => {
                                const audioUrl = getAudioUrl();
                                if (audioUrl) {
                                  // Create a temporary anchor element to trigger download
                                  const link = document.createElement("a");
                                  link.href = audioUrl;
                                  // Extract file extension from URL or default to wav
                                  const urlParts = audioUrl.split('.');
                                  const extension = urlParts.length > 1 
                                    ? urlParts[urlParts.length - 1].split('?')[0] 
                                    : 'wav';
                                  link.download = `call-recording-${selectedCall.callId}-${audioType}.${extension}`;
                                  document.body.appendChild(link);
                                  link.click();
                                  document.body.removeChild(link);
                                }
                              }}
                            >
                              <Download className="w-4 h-4" />
                              Download
                            </button>
                          </div>
                        </div>
                        <div ref={waveformRef} className="w-full h-16" />
                        <div className="flex items-center gap-4 mt-2">
                          <button
                            className="bg-primary-500 text-on-primary rounded-full p-2 hover:bg-primary-600"
                            onClick={handlePlayPause}
                          >
                            {isPlaying ? (
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                fill="none"
                                viewBox="0 0 24 24"
                                strokeWidth={1.5}
                                stroke="currentColor"
                                className="w-6 h-6"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M15.75 5.25v13.5m-7.5-13.5v13.5"
                                />
                              </svg>
                            ) : (
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                fill="none"
                                viewBox="0 0 24 24"
                                strokeWidth={1.5}
                                stroke="currentColor"
                                className="w-6 h-6"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M5.25 5.25l13.5 6.75-13.5 6.75V5.25z"
                                />
                              </svg>
                            )}
                          </button>
                          <select
                            className="border rounded px-2 py-1 text-xs text-gray-700 bg-white focus:outline-none"
                            value={playbackRate}
                            onChange={(e) =>
                              setPlaybackRate(Number(e.target.value))
                            }
                          >
                            {speedOptions.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}x
                              </option>
                            ))}
                          </select>
                          <span className="text-xs text-gray-700">
                            {Math.floor(currentTime / 60)
                              .toString()
                              .padStart(2, "0")}
                            :
                            {Math.floor(currentTime % 60)
                              .toString()
                              .padStart(2, "0")}
                            /
                            {Math.floor(duration / 60)
                              .toString()
                              .padStart(2, "0")}
                            :
                            {Math.floor(duration % 60)
                              .toString()
                              .padStart(2, "0")}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-gray-400 italic">
                        No recording available
                      </div>
                    )}
                  </div>
                  {/* Tabs for Transcript and Messages */}
                  <Tabs
                    value={activeTab}
                    onValueChange={setActiveTab}
                    className="w-full"
                  >
                    <TabsList className="mb-2">
                      <TabsTrigger value="transcript">Transcript</TabsTrigger>
                      <TabsTrigger value="messages">Messages</TabsTrigger>
                    </TabsList>
                    <TabsContent value="transcript">
                      <div className="border border-gray-200 rounded-xl bg-white p-6 mt-4">
                        <div className="flex items-center gap-2 mb-4">
                          <MessageSquare className="w-5 h-5 text-gray-500" />
                          <span className="font-bold text-lg">Transcript</span>
                        </div>
                        {selectedCall.messages &&
                        selectedCall.messages.length > 0 ? (
                          selectedCall.messages.map((msg, idx) => (
                            <div key={idx} className="mb-4">
                              <span
                                className={`font-bold ${
                                  msg.role === "bot"
                                    ? "text-primary-700"
                                    : "text-blue-700"
                                }`}
                              >
                                {msg.role === "bot" ? "AI" : "User"}
                              </span>
                              <div className="ml-2 text-gray-800 whitespace-pre-line">
                                {msg.message}
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="text-xs text-gray-400 italic">
                            No transcript available
                          </div>
                        )}
                      </div>
                    </TabsContent>
                    <TabsContent value="messages">
                      <div className="border border-gray-200 rounded-xl bg-white p-6 mt-4">
                        <div className="flex items-center gap-2 mb-4">
                          <Code className="w-5 h-5 text-gray-500" />
                          <span className="font-bold text-lg">Messages</span>
                        </div>
                        <pre className="text-xs text-gray-700 whitespace-pre-wrap">
                          {JSON.stringify(selectedCall.messages || [], null, 2)}
                        </pre>
                      </div>
                    </TabsContent>
                  </Tabs>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
