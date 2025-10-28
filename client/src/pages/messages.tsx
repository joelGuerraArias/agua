import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, Paperclip, X, Users, User, FileText, Video } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { formatDistanceToNow } from "date-fns";
import type { ProjectMessage } from "@shared/schema";
import { useActiveProject } from "@/contexts/ActiveProjectContext";

export default function MessagesPage() {
  const { toast } = useToast();
  const { activeProjectId, activeProjectName } = useActiveProject();
  const [message, setMessage] = useState("");
  const [recipientId, setRecipientId] = useState<number | null>(null);
  const [recipientName, setRecipientName] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<Array<{ fileName: string; fileData: string; fileSize: number; fileType: string }>>([]);
  const [showMentionSuggestions, setShowMentionSuggestions] = useState(false);
  const [mentionSearch, setMentionSearch] = useState("");
  const [cursorPosition, setCursorPosition] = useState(0);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: messages = [], isLoading } = useQuery<ProjectMessage[]>({
    queryKey: ["/api/messages", activeProjectId, recipientId],
    queryFn: async () => {
      if (!activeProjectId) return [];
      const params = new URLSearchParams({
        waterProjectId: activeProjectId.toString(),
        type: recipientId ? 'private' : 'public'
      });
      const response = await fetch(`/api/messages?${params}`);
      if (!response.ok) throw new Error('Failed to fetch messages');
      return response.json();
    },
    enabled: !!activeProjectId,
    refetchInterval: 5000,
  });

  const { data: teamMembersRaw = [] } = useQuery<any[]>({
    queryKey: [`/api/water-projects/${activeProjectId}/team`],
    enabled: !!activeProjectId,
  });

  // Construir nombre completo para cada miembro del equipo
  const teamMembers = teamMembersRaw.map(member => ({
    ...member,
    name: `${member.firstName || ''} ${member.lastName || ''}`.trim() || member.username || `Usuario ${member.userId}`
  }));

  const sendMessageMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to send message');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/messages"] });
      setMessage("");
      setAttachments([]);
      toast({
        title: "Mensaje enviado",
        description: "Tu mensaje se ha enviado correctamente",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo enviar el mensaje",
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    for (const file of Array.from(files)) {
      if (file.size > 6 * 1024 * 1024) {
        toast({
          title: "Archivo muy grande",
          description: "Los archivos deben ser menores a 6MB",
          variant: "destructive",
        });
        continue;
      }

      const reader = new FileReader();
      reader.onload = () => {
        setAttachments(prev => [
          ...prev,
          {
            fileName: file.name,
            fileData: reader.result as string,
            fileSize: file.size,
            fileType: file.type,
          },
        ]);
      };
      reader.readAsDataURL(file);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleMessageChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    const cursorPos = e.target.selectionStart;
    setMessage(value);
    setCursorPosition(cursorPos);

    // Detectar si se está escribiendo una mención
    const textBeforeCursor = value.substring(0, cursorPos);
    const lastAtSymbol = textBeforeCursor.lastIndexOf('@');
    
    if (lastAtSymbol !== -1) {
      const textAfterAt = textBeforeCursor.substring(lastAtSymbol + 1);
      // Verificar que no haya espacios después del @
      if (!textAfterAt.includes(' ')) {
        setMentionSearch(textAfterAt.toLowerCase());
        setShowMentionSuggestions(true);
        setSelectedSuggestionIndex(0);
        return;
      }
    }
    
    setShowMentionSuggestions(false);
  };

  const insertMention = (member: any) => {
    const textBeforeCursor = message.substring(0, cursorPosition);
    const textAfterCursor = message.substring(cursorPosition);
    const lastAtSymbol = textBeforeCursor.lastIndexOf('@');
    
    const userName = member.name || member.username || `Usuario ${member.userId}`;
    const newText = 
      textBeforeCursor.substring(0, lastAtSymbol) + 
      `@${userName} ` + 
      textAfterCursor;
    
    setMessage(newText);
    setShowMentionSuggestions(false);
    setMentionSearch("");
    
    // Enfocar el textarea y colocar el cursor después de la mención
    setTimeout(() => {
      if (textareaRef.current) {
        const newCursorPos = lastAtSymbol + userName.length + 2; // +2 por @ y espacio
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
      }
    }, 0);
  };

  const filteredSuggestions = teamMembers.filter((member) => {
    const name = (member.name || member.username || '').toLowerCase();
    return name.includes(mentionSearch);
  }).slice(0, 5); // Mostrar máximo 5 sugerencias

  const handleSendMessage = () => {
    if (!message.trim() && attachments.length === 0) return;
    if (!activeProjectId) return;

    sendMessageMutation.mutate({
      waterProjectId: activeProjectId,
      content: message || "(archivo adjunto)",
      attachments: attachments.length > 0 ? attachments : null,
      isPublic: recipientId === null,
      recipientId,
      recipientName,
    });
  };

  const publicMessages = messages.filter(m => m.isPublic);
  const privateMessages = messages.filter(m => !m.isPublic);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (!activeProjectId) {
    return (
      <div className="w-full p-6">
        <Card>
          <CardHeader>
            <CardTitle>Mensajería</CardTitle>
            <CardDescription>
              Selecciona un proyecto activo en el menú superior para ver los mensajes
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full p-6">
      <h1 className="text-3xl font-bold mb-6">Mensajería - {activeProjectName}</h1>

      <Tabs defaultValue="public" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="public" data-testid="tab-public-messages">
            <Users className="mr-2 h-4 w-4" />
            Mensajes Públicos
          </TabsTrigger>
          <TabsTrigger value="private" data-testid="tab-private-messages">
            <User className="mr-2 h-4 w-4" />
            Mensajes Directos
          </TabsTrigger>
        </TabsList>

        <TabsContent value="public">
          <Card>
            <CardHeader>
              <CardTitle>Chat Público del Proyecto</CardTitle>
              <CardDescription>
                Todos los miembros del equipo pueden ver estos mensajes
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[500px] pr-4">
                {isLoading ? (
                  <div className="text-center py-10 text-muted-foreground">Cargando mensajes...</div>
                ) : publicMessages.length === 0 ? (
                  <div className="text-center py-10 text-muted-foreground">No hay mensajes públicos</div>
                ) : (
                  <div className="space-y-4">
                    {publicMessages.map((msg) => (
                      <MessageBubble key={msg.id} message={msg} />
                    ))}
                  </div>
                )}
                <div ref={messagesEndRef} />
              </ScrollArea>

              <div className="mt-4 space-y-2">
                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {attachments.map((att, idx) => (
                      <Badge key={idx} variant="secondary" className="flex items-center gap-1">
                        {att.fileType.startsWith('video/') ? <Video className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
                        {att.fileName}
                        <button onClick={() => setAttachments(prev => prev.filter((_, i) => i !== idx))}>
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
                <div className="flex gap-2 relative">
                  <Input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    onChange={handleFileSelect}
                    multiple
                    accept="video/*,application/pdf,.doc,.docx,.xls,.xlsx"
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => fileInputRef.current?.click()}
                    data-testid="button-attach-file"
                  >
                    <Paperclip className="h-4 w-4" />
                  </Button>
                  <div className="flex-1 relative">
                    <Textarea
                      ref={textareaRef}
                      placeholder="Escribe un mensaje... (usa @ para mencionar usuarios)"
                      value={message}
                      onChange={handleMessageChange}
                      onKeyDown={(e) => {
                        if (showMentionSuggestions && filteredSuggestions.length > 0) {
                          if (e.key === "ArrowDown") {
                            e.preventDefault();
                            setSelectedSuggestionIndex((prev) => 
                              prev < filteredSuggestions.length - 1 ? prev + 1 : prev
                            );
                          } else if (e.key === "ArrowUp") {
                            e.preventDefault();
                            setSelectedSuggestionIndex((prev) => prev > 0 ? prev - 1 : prev);
                          } else if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            insertMention(filteredSuggestions[selectedSuggestionIndex]);
                          } else if (e.key === "Escape") {
                            e.preventDefault();
                            setShowMentionSuggestions(false);
                          }
                        } else if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage();
                        }
                      }}
                      className="min-h-[60px]"
                      data-testid="input-message"
                    />
                    {showMentionSuggestions && filteredSuggestions.length > 0 && (
                      <Card className="absolute bottom-full mb-2 w-full max-h-60 overflow-auto z-50 shadow-lg">
                        <CardContent className="p-2">
                          <div className="text-xs text-muted-foreground mb-2 px-2">
                            Mencionar a:
                          </div>
                          <div className="space-y-1">
                            {filteredSuggestions.map((member, index) => (
                              <Button
                                key={member.userId}
                                variant={selectedSuggestionIndex === index ? "default" : "ghost"}
                                className="w-full justify-start"
                                onClick={() => insertMention(member)}
                              >
                                <Avatar className="h-6 w-6 mr-2">
                                  <AvatarFallback className="text-xs">
                                    {(member.name || member.username || "U").substring(0, 2).toUpperCase()}
                                  </AvatarFallback>
                                </Avatar>
                                {member.name || member.username}
                                <Badge variant="secondary" className="ml-auto text-xs">
                                  {member.role}
                                </Badge>
                              </Button>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                  <Button
                    onClick={handleSendMessage}
                    disabled={sendMessageMutation.isPending || (!message.trim() && attachments.length === 0)}
                    data-testid="button-send-message"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="private">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="md:col-span-1">
              <CardHeader>
                <CardTitle>Miembros del Equipo</CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[500px]">
                  <div className="space-y-2">
                    {teamMembers.map((member) => (
                      <Button
                        key={member.userId}
                        variant={recipientId === member.userId ? "default" : "ghost"}
                        className="w-full justify-start"
                        onClick={() => {
                          setRecipientId(member.userId);
                          setRecipientName(member.name || member.username || `Usuario ${member.userId}`);
                        }}
                        data-testid={`button-select-user-${member.userId}`}
                      >
                        <Avatar className="h-6 w-6 mr-2">
                          <AvatarFallback className="text-xs">
                            {(member.name || member.username || "U").substring(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        {member.name || member.username || `Usuario ${member.userId}`}
                        <Badge variant="secondary" className="ml-auto text-xs">
                          {member.role}
                        </Badge>
                      </Button>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle>
                  {recipientName ? `Chat con ${recipientName}` : "Selecciona un miembro"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {recipientId ? (
                  <>
                    <ScrollArea className="h-[400px] pr-4">
                      {isLoading ? (
                        <div className="text-center py-10 text-muted-foreground">Cargando mensajes...</div>
                      ) : privateMessages.length === 0 ? (
                        <div className="text-center py-10 text-muted-foreground">No hay mensajes</div>
                      ) : (
                        <div className="space-y-4">
                          {privateMessages.map((msg) => (
                            <MessageBubble key={msg.id} message={msg} />
                          ))}
                        </div>
                      )}
                      <div ref={messagesEndRef} />
                    </ScrollArea>

                    <div className="mt-4 space-y-2">
                      {attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {attachments.map((att, idx) => (
                            <Badge key={idx} variant="secondary" className="flex items-center gap-1">
                              {att.fileType.startsWith('video/') ? <Video className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
                              {att.fileName}
                              <button onClick={() => setAttachments(prev => prev.filter((_, i) => i !== idx))}>
                                <X className="h-3 w-3" />
                              </button>
                            </Badge>
                          ))}
                        </div>
                      )}
                      <div className="flex gap-2 relative">
                        <Input
                          type="file"
                          ref={fileInputRef}
                          className="hidden"
                          onChange={handleFileSelect}
                          multiple
                          accept="video/*,application/pdf,.doc,.docx,.xls,.xlsx"
                        />
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => fileInputRef.current?.click()}
                          data-testid="button-attach-file-private"
                        >
                          <Paperclip className="h-4 w-4" />
                        </Button>
                        <div className="flex-1 relative">
                          <Textarea
                            ref={textareaRef}
                            placeholder="Escribe un mensaje privado... (usa @ para mencionar usuarios)"
                            value={message}
                            onChange={handleMessageChange}
                            onKeyDown={(e) => {
                              if (showMentionSuggestions && filteredSuggestions.length > 0) {
                                if (e.key === "ArrowDown") {
                                  e.preventDefault();
                                  setSelectedSuggestionIndex((prev) => 
                                    prev < filteredSuggestions.length - 1 ? prev + 1 : prev
                                  );
                                } else if (e.key === "ArrowUp") {
                                  e.preventDefault();
                                  setSelectedSuggestionIndex((prev) => prev > 0 ? prev - 1 : prev);
                                } else if (e.key === "Enter" && !e.shiftKey) {
                                  e.preventDefault();
                                  insertMention(filteredSuggestions[selectedSuggestionIndex]);
                                } else if (e.key === "Escape") {
                                  e.preventDefault();
                                  setShowMentionSuggestions(false);
                                }
                              } else if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                handleSendMessage();
                              }
                            }}
                            className="min-h-[60px]"
                            data-testid="input-message-private"
                          />
                          {showMentionSuggestions && filteredSuggestions.length > 0 && (
                            <Card className="absolute bottom-full mb-2 w-full max-h-60 overflow-auto z-50 shadow-lg">
                              <CardContent className="p-2">
                                <div className="text-xs text-muted-foreground mb-2 px-2">
                                  Mencionar a:
                                </div>
                                <div className="space-y-1">
                                  {filteredSuggestions.map((member, index) => (
                                    <Button
                                      key={member.userId}
                                      variant={selectedSuggestionIndex === index ? "default" : "ghost"}
                                      className="w-full justify-start"
                                      onClick={() => insertMention(member)}
                                    >
                                      <Avatar className="h-6 w-6 mr-2">
                                        <AvatarFallback className="text-xs">
                                          {(member.name || member.username || "U").substring(0, 2).toUpperCase()}
                                        </AvatarFallback>
                                      </Avatar>
                                      {member.name || member.username}
                                      <Badge variant="secondary" className="ml-auto text-xs">
                                        {member.role}
                                      </Badge>
                                    </Button>
                                  ))}
                                </div>
                              </CardContent>
                            </Card>
                          )}
                        </div>
                        <Button
                          onClick={handleSendMessage}
                          disabled={sendMessageMutation.isPending || (!message.trim() && attachments.length === 0)}
                          data-testid="button-send-message-private"
                        >
                          <Send className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-20 text-muted-foreground">
                    Selecciona un miembro del equipo para iniciar una conversación
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function MessageBubble({ message }: { message: ProjectMessage }) {
  // Función para resaltar menciones en el texto
  const renderMessageWithMentions = (text: string): (string | JSX.Element)[] | string => {
    // Buscar patrones como @nombre o @nombre apellido
    const mentionRegex = /@(\w+(?:\s+\w+)?)/g;
    const parts: (string | JSX.Element)[] = [];
    let lastIndex = 0;
    let match;

    while ((match = mentionRegex.exec(text)) !== null) {
      // Agregar texto antes de la mención
      if (match.index > lastIndex) {
        parts.push(text.substring(lastIndex, match.index));
      }
      
      // Agregar la mención resaltada
      parts.push(
        <span key={match.index} className="bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-1 rounded font-medium">
          {match[0]}
        </span>
      );
      
      lastIndex = match.index + match[0].length;
    }
    
    // Agregar el texto restante
    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex));
    }
    
    return parts.length > 0 ? parts : text;
  };

  return (
    <div className="flex gap-3">
      <Avatar className="h-8 w-8">
        <AvatarFallback className="text-xs">
          {(message.senderName || "U").substring(0, 2).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1">
        <div className="flex items-baseline gap-2">
          <span className="font-semibold text-sm">{message.senderName}</span>
          <span className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(message.createdAt || Date.now()), { addSuffix: true })}
          </span>
        </div>
        <div className="mt-1 bg-muted p-3 rounded-lg">
          <p className="text-sm whitespace-pre-wrap">{renderMessageWithMentions(message.content || "") as any}</p>
          {message.attachments && Array.isArray(message.attachments) && message.attachments.length > 0 && (
            <div className="mt-2 space-y-1">
              {message.attachments.map((att: any, idx: number) => (
                <a
                  key={idx}
                  href={att.fileData}
                  download={att.fileName}
                  className="flex items-center gap-2 text-sm text-blue-600 hover:underline"
                >
                  {att.fileType.startsWith('video/') ? <Video className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                  {att.fileName} ({(att.fileSize / 1024).toFixed(1)} KB)
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
