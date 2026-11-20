import React, { useState, useEffect } from "react";
import { X, UserPlus, Trash2, Users, Shield, Loader2, CheckCircle, AlertCircle, Mail } from "lucide-react";
import fileService from "../services/file.service";

export const ShareModal = ({ file, isOpen, onClose, onAccessChanged }) => {
  const [recipientEmail, setRecipientEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetchingUsers, setFetchingUsers] = useState(true);
  const [sharedUsers, setSharedUsers] = useState([]);
  const [revokingId, setRevokingId] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null); // { type: 'success' | 'error', text: string }

  const loadSharedUsers = async () => {
    try {
      setFetchingUsers(true);
      const res = await fileService.getSharedUsers(file.fileId);
      setSharedUsers(res.data.sharedUsers || []);
    } catch (err) {
      console.error("Failed to load shared users:", err);
    } finally {
      setFetchingUsers(false);
    }
  };

  useEffect(() => {
    if (isOpen && file?.fileId) {
      loadSharedUsers();
      setStatusMessage(null);
      setRecipientEmail("");
    }
  }, [isOpen, file?.fileId]);

  if (!isOpen) return null;

  const handleShare = async (e) => {
    e.preventDefault();
    if (!recipientEmail || !recipientEmail.trim()) return;

    try {
      setLoading(true);
      setStatusMessage(null);

      const res = await fileService.shareFile(file.fileId, recipientEmail.trim());

      setStatusMessage({
        type: "success",
        text: res.message || `Access successfully granted to ${recipientEmail}`
      });
      setRecipientEmail("");
      await loadSharedUsers();
      if (onAccessChanged) onAccessChanged();
    } catch (err) {
      const msg = err.response?.data?.error?.message || err.response?.data?.message || err.message || "Failed to grant access";
      setStatusMessage({ type: "error", text: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async (userId, userEmail) => {
    try {
      setRevokingId(userId);
      setStatusMessage(null);

      await fileService.revokeFileAccess(file.fileId, userId);

      setStatusMessage({
        type: "success",
        text: `Access revoked for ${userEmail}`
      });
      await loadSharedUsers();
      if (onAccessChanged) onAccessChanged();
    } catch (err) {
      const msg = err.response?.data?.error?.message || err.response?.data?.message || err.message || "Failed to revoke access";
      setStatusMessage({ type: "error", text: msg });
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl shadow-cyan-950/20 overflow-hidden">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">Share Document Access</h2>
              <p className="text-xs text-slate-400 truncate max-w-xs">{file?.originalFileName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6">
          
          {/* Status Alert Banner */}
          {statusMessage && (
            <div
              className={`p-3.5 rounded-2xl text-xs flex items-center gap-2.5 transition-all ${
                statusMessage.type === "success"
                  ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-300"
                  : "bg-red-500/10 border border-red-500/30 text-red-300"
              }`}
            >
              {statusMessage.type === "success" ? (
                <CheckCircle className="w-4 h-4 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* Add Recipient Form */}
          <form onSubmit={handleShare} className="space-y-3">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-cyan-400" />
              <span>Grant Access to Registered User (by Email)</span>
            </label>
            <div className="flex gap-2">
              <input
                type="email"
                required
                placeholder="colleague@university.edu"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                className="flex-1 px-4 py-2.5 text-xs rounded-xl bg-slate-950/80 border border-slate-800 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/30 transition-all font-mono"
              />
              <button
                type="submit"
                disabled={loading || !recipientEmail.trim()}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-cyan-500/20"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Granting...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Grant Access</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Granted users can view, audit, and decrypt this document using on-chain anchored keys.
            </p>
          </form>

          {/* Currently Shared Users List */}
          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-indigo-400" />
                <span>Authorized Recipients ({sharedUsers.length})</span>
              </h3>
              <span className="text-[10px] text-slate-500 font-mono flex items-center gap-1">
                <Shield className="w-3 h-3 text-emerald-400" />
                ACL Protected
              </span>
            </div>

            {fetchingUsers ? (
              <div className="py-6 flex items-center justify-center text-slate-500 gap-2 text-xs">
                <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                <span>Loading access list...</span>
              </div>
            ) : sharedUsers.length === 0 ? (
              <div className="p-4 rounded-2xl bg-slate-950/40 border border-dashed border-slate-800 text-center text-xs text-slate-500">
                This document is private to you. No other users have been granted access yet.
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {sharedUsers.map((grant) => (
                  <div
                    key={grant.accessId || grant.userId}
                    className="flex items-center justify-between p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80 hover:border-slate-700/60 transition-all"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-300 font-bold text-xs flex-shrink-0">
                        {grant.name ? grant.name.charAt(0).toUpperCase() : "U"}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-200 truncate">{grant.name || "User"}</p>
                        <p className="text-[11px] text-slate-400 font-mono truncate">{grant.email}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={revokingId === grant.userId}
                      onClick={() => handleRevoke(grant.userId, grant.email)}
                      className="p-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors flex items-center gap-1 text-xs"
                      title="Revoke Access"
                    >
                      {revokingId === grant.userId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-red-400" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-950/60 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
