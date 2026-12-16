import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AgencyPlan } from "@/types/plans";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Shield,
  Users,
  DollarSign,
  MoreVertical,
  Loader2,
  Star,
  Clock,
  Archive,
  GripVertical
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface SortableAgencyPlanCardProps {
  plan: AgencyPlan;
  onDelete: (plan: AgencyPlan) => void;
  isDeleting: boolean;
  onEdit: (plan: AgencyPlan) => void;
}

export function SortableAgencyPlanCard({
  plan,
  onDelete,
  isDeleting,
  onEdit,
}: SortableAgencyPlanCardProps) {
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

  const getMainPrice = (plan: AgencyPlan) => {
    if (!plan.prices || plan.prices.length === 0) {
      return "Price not configured";
    }

    const monthlyPrice = plan.prices.find((p) => p.interval === "month");
    if (monthlyPrice) {
      return `$${(monthlyPrice.amount / 100).toFixed(2)}/month`;
    }

    return "Price not configured";
  };

  const getPriceDisplay = (plan: AgencyPlan) => {
    return getMainPrice(plan);
  };

  return (
    <Card
      ref={setNodeRef}
      style={style}
      className="hover:shadow-md transition-shadow relative"
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            {/* Drag Handle */}
            <div 
               {...attributes} 
               {...listeners}
               className="cursor-grab active:cursor-grabbing p-1.5 rounded-md hover:bg-gray-100 text-gray-400 hover:text-gray-600 -ml-2"
             >
               <GripVertical className="h-5 w-5" />
             </div>
            <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                {plan.name}
                {plan.is_default && (
                  <Star className="h-4 w-4 text-yellow-500 fill-current" />
                )}
              </CardTitle>
              <CardDescription className="text-sm text-gray-600">
                {getMainPrice(plan)}
              </CardDescription>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <MoreVertical className="h-4 w-4" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => onEdit(plan)}
              >
                <Users className="h-4 w-4 mr-2" />
                Assign to Agencies
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onDelete(plan)}
                className="text-orange-600"
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Archive className="h-4 w-4 mr-2" />
                )}
                {isDeleting
                  ? "Archiving..."
                  : "Archive"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="space-y-4">
          {/* Status */}
          <div className="flex items-center justify-between">
            <Badge
              variant={plan.active ? "default" : "secondary"}
              className={
                plan.active
                  ? "bg-green-100 text-green-800 hover:bg-green-100"
                  : ""
              }
            >
              {plan.active ? "Active" : "Inactive"}
            </Badge>
            <span className="text-xs text-gray-500">
              {formatDistanceToNow(new Date(plan.createdAt), {
                addSuffix: true,
              })}
            </span>
          </div>

          {/* Description */}
          {plan.description && (
            <div>
              <p className="text-sm text-gray-700 line-clamp-2">
                {plan.description}
              </p>
            </div>
          )}

          {/* Plan Details */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Users className="h-4 w-4" />
              <span>{plan.limits?.max_clients === -1 ? "Unlimited clients" : `Max ${plan.limits?.max_clients || 0} clients`}</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <DollarSign className="h-4 w-4" />
              <span>{getPriceDisplay(plan)}</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Clock className="h-4 w-4" />
              <span>
                {plan.trial_days} day
                {plan.trial_days !== 1 ? "s" : ""} trial
              </span>
            </div>
            {/* Visibility */}
            <div className="flex items-center gap-2 text-sm">
              {plan.visibility === "specific" ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs font-medium">
                  <Users className="h-3 w-3" />
                  {plan.allowed_agencies?.length || 0} agencies
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs font-medium">
                  All agencies
                </span>
              )}
            </div>
          </div>

          {/* Stripe Integration Status */}
          <div className="pt-2 border-t">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500">
                Stripe Integration:
              </span>
              <Badge
                variant={
                  plan.stripe_product_id ? "default" : "secondary"
                }
                className={
                  plan.stripe_product_id
                    ? "bg-purple-100 text-purple-800 hover:bg-purple-100"
                    : "text-xs"
                }
              >
                {plan.stripe_product_id ? "Connected" : "Pending"}
              </Badge>
            </div>
            {plan.stripe_product_id && (
              <div className="mt-1 text-xs text-gray-400">
                Product: {plan.stripe_product_id.substring(0, 20)}...
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
