import { Navigate } from "react-router-dom";

export default function FeatureGate({ enabled, children, to= '/dashboard' }) {
	if (!enabled) {
		return <Navigate to={to} replace />;
	}
	return children;
}