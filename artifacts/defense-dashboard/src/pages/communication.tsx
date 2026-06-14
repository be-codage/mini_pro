import React, { useState, useEffect, useRef } from "react";
import { 
  useListUsers, 
  useListMessages, 
  useSendMessage, 
  useSummarizeConversation,
  useGetCurrentUser,
  getListMessagesQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { 
  Send, Bot, User as UserIcon, Shield, Search
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

export default function Communication() {
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [msgContent, setMsgContent] = useState("");
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [summaryText, setSummaryText] = useState("");
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: currentUser } = useGetCurrentUser();
  const { data: users, isLoading: loadingUsers } = useListUsers();
  const { data: messages, isLoading: loadingMessages } = useListMessages(
    { withUserId: selectedUserId || undefined },
    { query: { enabled: !!selectedUserId } as any }
  );

  const sendMutation = useSendMessage();
  const summarizeMutation = useSummarizeConversation();

  // Auto-scroll to bottom of chat
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgContent.trim() || !selectedUserId) return;

    sendMutation.mutate({ data: { receiverId: selectedUserId, content: msgContent } }, {
      onSuccess: () => {
        setMsgContent("");
        queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey({ withUserId: selectedUserId }) });
      }
    });
  };

  const handleSummarize = () => {
    if (!selectedUserId) return;

    summarizeMutation.mutate({ data: { withUserId: selectedUserId } }, {
      onSuccess: (res) => {
        setSummaryText(res.summary);
        setSummaryOpen(true);
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Summary Failed", description: err.message });
      }
    });
  };

  const otherUsers = users?.filter(u => u.id !== currentUser?.id) || [];
  const selectedUser = users?.find(u => u.id === selectedUserId);

  return (
    <div className="p-6 h-[calc(100vh-2rem)] flex flex-col space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-wider text-foreground uppercase">Secure Comms</h1>
        <p className="text-sm text-muted-foreground font-mono mt-1">Encrypted direct channel</p>
      </div>

      <div className="flex-1 flex overflow-hidden gap-6 rounded-lg border border-border bg-card shadow-sm">
        {/* Users List */}
        <div className="w-80 flex flex-col border-r border-border bg-muted/10">
          <div className="p-4 border-b border-border">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search personnel..." className="pl-9 font-mono text-sm bg-background" />
            </div>
          </div>
          <ScrollArea className="flex-1">
            {loadingUsers ? (
              <div className="p-4 space-y-4">
                {[1,2,3,4].map(i => <Skeleton key={i} className="h-16 w-full" />)}
              </div>
            ) : (
              <div className="divide-y divide-border/50">
                {otherUsers.map(user => (
                  <button
                    key={user.id}
                    onClick={() => setSelectedUserId(user.id)}
                    className={`w-full text-left p-4 hover:bg-muted/50 transition-colors flex items-center gap-3 ${selectedUserId === user.id ? 'bg-muted border-l-2 border-l-primary' : ''}`}
                  >
                    <Avatar className="h-10 w-10 border border-border">
                      <AvatarFallback className="bg-background font-mono text-xs uppercase text-primary">
                        {user.name.substring(0, 2)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 overflow-hidden">
                      <div className="font-medium text-sm truncate">{user.name}</div>
                      <div className="text-[0.65rem] font-mono uppercase text-muted-foreground tracking-wider">{user.role}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col bg-background">
          {selectedUserId ? (
            <>
              <div className="h-16 border-b border-border flex items-center justify-between px-6 bg-muted/10">
                <div className="flex items-center gap-3">
                  <Shield className="w-5 h-5 text-primary" />
                  <div>
                    <div className="font-bold text-sm tracking-wide">{selectedUser?.name}</div>
                    <div className="text-[0.65rem] font-mono uppercase text-muted-foreground tracking-widest">{selectedUser?.role} • Encrypted Connection</div>
                  </div>
                </div>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="font-mono text-xs uppercase"
                  onClick={handleSummarize}
                  disabled={summarizeMutation.isPending || !messages?.length}
                >
                  {summarizeMutation.isPending ? "Processing..." : <><Bot className="w-3.5 h-3.5 mr-2" /> AI Summary</>}
                </Button>
              </div>

              <div className="flex-1 overflow-y-auto p-6" ref={scrollRef}>
                {loadingMessages ? (
                  <div className="flex items-center justify-center h-full">
                    <span className="font-mono text-xs text-muted-foreground uppercase animate-pulse">Decrypting messages...</span>
                  </div>
                ) : messages?.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-muted-foreground opacity-50">
                    <Shield className="w-12 h-12 mb-4" />
                    <span className="font-mono text-xs uppercase tracking-widest">Secure Channel Open</span>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {messages?.map(msg => {
                      const isMe = msg.senderId === currentUser?.id;
                      return (
                        <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[70%] rounded-lg p-3 ${isMe ? 'bg-primary/20 text-foreground border border-primary/30 rounded-br-none' : 'bg-muted text-foreground border border-border rounded-bl-none'}`}>
                            <div className="text-[0.65rem] font-mono text-muted-foreground uppercase mb-1 tracking-widest">
                              {isMe ? 'You' : msg.senderName} • {format(new Date(msg.createdAt), "HH:mm")}
                            </div>
                            <div className="text-sm whitespace-pre-wrap">{msg.content}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-border bg-muted/10">
                <form onSubmit={handleSend} className="flex gap-2">
                  <Input 
                    value={msgContent}
                    onChange={e => setMsgContent(e.target.value)}
                    placeholder="Type encrypted message..."
                    className="flex-1 bg-background font-mono text-sm"
                    disabled={sendMutation.isPending}
                  />
                  <Button type="submit" size="icon" disabled={!msgContent.trim() || sendMutation.isPending}>
                    <Send className="w-4 h-4" />
                  </Button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
              <div className="text-center">
                <UserIcon className="w-12 h-12 mx-auto mb-4 opacity-20" />
                <span className="font-mono text-sm uppercase tracking-widest">Select Personnel to initiate comms</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <Dialog open={summaryOpen} onOpenChange={setSummaryOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="font-mono uppercase tracking-wider flex items-center gap-2">
              <Bot className="w-5 h-5 text-primary" /> AI Conversation Summary
            </DialogTitle>
          </DialogHeader>
          <div className="p-4 bg-muted/50 rounded-md border border-border mt-4">
            <p className="text-sm leading-relaxed text-foreground">{summaryText}</p>
          </div>
          <div className="flex justify-end mt-4">
            <Button onClick={() => setSummaryOpen(false)} variant="outline" className="font-mono uppercase text-xs">Close</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}