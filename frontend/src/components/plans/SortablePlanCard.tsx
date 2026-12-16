import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ClientPlan } from "@/types/plans";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Shield,
  Users,
  Phone,
  BookOpen,
  Cog,
  FileText,
  Loader2,
  Clock,
  Zap,
  Archive,
  Infinity,
  GripVertical
} from "lucide-react";

interface SortablePlanCardProps {
  plan: ClientPlan;
  onDelete: (id: string, name: string) => void;
  isDeleting: boolean;
  onEdit: (plan: ClientPlan) => void;
}

export function SortablePlanCard({
  plan,
  onDelete,
  isDeleting,
  onEdit,
}: SortablePlanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: plan._id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : "auto",
    opacity: isDragging ? 0.5 : 1,
  };

  const formatPrice = (plan: ClientPlan) => {
    if (!plan.prices || plan.prices.length === 0) {
      return "No pricing";
    }

    const monthlyPrice = plan.prices.find((p) => p.interval === "month");
    if (monthlyPrice) {
      return `$${(monthlyPrice.amount / 100).toFixed(0)}/month`;
    }

    return "No pricing";
  };

  const getLimitIcon = (limitType: string) => {
    switch (limitType) {
      case "voice_agents":
        return <Users className="h-4 w-4" />;
      case "phone_numbers":
        return <Phone className="h-4 w-4" />;
      case "knowledge_bases":
        return <BookOpen className="h-4 w-4" />;
      case "functions":
        return <Cog className="h-4 w-4" />;
      case "files":
        return <FileText className="h-4 w-4" />;
      case "monthly_minutes":
        return <Clock className="h-4 w-4" />;
      default:
        return <Shield className="h-4 w-4" />;
    }
  };

  const getLimitLabel = (limitType: string) => {
    switch (limitType) {
      case "voice_agents":
        return "Voice Agents";
      case "phone_numbers":
        return "Phone Numbers";
      case "knowledge_bases":
        return "Knowledge Bases";
      case "functions":
        return "Functions";
      case "files":
        return "Files";
      case "monthly_minutes":
        return "Monthly Minutes";
      default:
        return limitType.replace("_", " ");
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group relative bg-white rounded-2xl border border-gray-100 p-6 hover:shadow-lg hover:border-primary-200 transition-all duration-200 overflow-hidden"
    >
      {/* Accent gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary-50/30 to-primary-100/30 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

      {/* Status badge and Actions */}
      <div className="relative z-10 flex justify-between items-start mb-4">
        <Badge
          variant={plan.active ? "default" : "secondary"}
          className={`${
            plan.active
              ? "bg-green-100 text-green-700 border-green-200"
              : "bg-gray-100 text-gray-600"
          }`}
        >
          {plan.active ? "Active" : "Inactive"}
        </Badge>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
           {/* Drag Handle */}
           <div 
             {...attributes} 
             {...listeners}
             className="cursor-grab active:cursor-grabbing p-1.5 rounded-md hover:bg-gray-100 text-gray-400 hover:text-gray-600 mr-1"
           >
             <GripVertical className="h-5 w-5" />
           </div>

          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 hover:bg-orange-50 hover:text-orange-600"
            onClick={() => onDelete(plan._id, plan.name)}
            disabled={isDeleting}
            title="Archive Plan"
          >
            {isDeleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Archive className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>

      {/* Plan header */}
      <div className="relative z-10 mb-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center shadow-sm">
            <Shield className="h-5 w-5 text-white" />
          </div>
          <div className="flex-1">
            <h3 className="text-xl font-bold text-gray-900">
              {plan.name}
            </h3>
            <p className="text-sm text-gray-500">
              {plan.description}
            </p>
          </div>
        </div>
      </div>

      {/* Pricing */}
      <div className="relative z-10 mb-6">
        <div className="text-2xl font-bold text-gray-900 mb-1">
          {formatPrice(plan)}
        </div>
        {plan.trial_days > 0 && (
          <div className="flex items-center gap-1 text-sm text-primary-600 font-medium">
            <Zap className="h-3 w-3" />
            {plan.trial_days} days free trial
          </div>
        )}
      </div>

      {/* Limits grid */}
      <div className="relative z-10 mb-6">
        <div className="grid grid-cols-2 gap-3">
          {Object.entries(plan.limits).map(([key, value]) => (
            <div
              key={key}
              className="flex items-center gap-2 p-2 rounded-lg bg-gray-50/50"
            >
              <div className="w-6 h-6 bg-gradient-to-br from-primary-100 to-primary-200 rounded-lg flex items-center justify-center">
                {getLimitIcon(key)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-gray-900 truncate flex items-center gap-1">
                  {value === -1 ? (
                    <>
                      <Infinity className="h-4 w-4 text-primary-500" />
                    </>
                  ) : (
                    value
                  )}
                </div>
                <div className="text-xs text-gray-500 truncate">
                  {getLimitLabel(key)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Visibility & Assign Button */}
      <div className="relative z-10 mb-4 flex items-center justify-between">
        {plan.visibility === "specific" ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs font-medium">
            <Users className="h-3 w-3" />
            {plan.allowed_clients?.length || 0} clients
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs font-medium">
            All clients
          </span>
        )}
        <Button
          variant="outline"
          size="sm"
          className="h-8 px-3 text-xs font-medium border-primary-300 text-primary-600 hover:bg-primary-50 hover:border-primary-400"
          onClick={() => onEdit(plan)}
        >
          <Users className="h-3.5 w-3.5 mr-1.5" />
          Assign Clients
        </Button>
      </div>

      {/* Addon Minutes Pricing */}
      {plan.addon_credit_pricing && (
        <div className="relative z-10 mb-4 p-3 bg-gradient-to-r from-primary-50 to-primary-100 rounded-xl border border-primary-200">
          <div className="flex items-center gap-2 mb-1">
            <Shield className="h-4 w-4 text-primary-600" />
            <span className="text-sm font-semibold text-primary-900">
              Addon Minutes
            </span>
          </div>
          <div className="text-sm font-bold text-primary-800">
            $
            {(
              plan.addon_credit_pricing.price_per_minute / 100
            ).toFixed(2)}{" "}
            per minute
          </div>
          {plan.addon_credit_pricing.description && (
            <div className="text-xs text-primary-600 mt-1">
              {plan.addon_credit_pricing.description}
            </div>
          )}
        </div>
      )}

      {/* Created date */}
      <div className="relative z-10 text-xs text-gray-400">
        Created {new Date(plan.createdAt).toLocaleDateString()}
      </div>
    </div>
  );
}
